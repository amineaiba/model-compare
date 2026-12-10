import time
from collections import Counter

import numpy as np
from scipy.cluster.hierarchy import dendrogram as scipy_dendrogram
from scipy.cluster.hierarchy import linkage
from sklearn.cluster import DBSCAN, AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import (
    adjusted_rand_score,
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)

from app.errors import DataError
from app.schemas import (
    ClusterRequest,
    ClusterResponse,
    ClusterResult,
    DendrogramRequest,
    DendrogramResponse,
    ElbowPoint,
    ElbowRequest,
)
from app.services.classification import build_model
from app.services.datasets import prepare
from app.services.medoids_diana import Diana, KMedoids

MODELS = {
    "kmeans": lambda **p: KMeans(random_state=42, n_init="auto", **p),
    "kmedoids": KMedoids,
    "agnes": AgglomerativeClustering,
    "diana": Diana,
    "dbscan": DBSCAN,
}


def _metrics(x: np.ndarray, labels: np.ndarray) -> tuple[float | None, float | None, float | None]:
    """Scores on non-noise points. None when there are fewer than 2 clusters."""
    mask = labels != -1
    x, labels = x[mask], labels[mask]
    n_clusters = len(set(labels))
    if n_clusters < 2 or n_clusters >= len(labels):
        return None, None, None
    return (
        float(silhouette_score(x, labels)),
        float(davies_bouldin_score(x, labels)),
        float(calinski_harabasz_score(x, labels)),
    )


def cluster(req: ClusterRequest) -> ClusterResponse:
    x, features, target = prepare(req.dataset, req.scale)
    pca = PCA(n_components=min(3, x.shape[1]), random_state=42).fit(x)
    points = pca.transform(x)

    results = []
    for algo in req.algorithms:
        model = build_model(MODELS, algo.name, algo.params)
        start = time.perf_counter()
        try:
            labels = model.fit_predict(x)
        except ValueError as exc:
            raise DataError(f"{algo.name}: {exc}") from exc
        train_ms = (time.perf_counter() - start) * 1000

        silhouette, davies_bouldin, calinski = _metrics(x, labels)
        # ARI compares the clusters with the left-out column (the true classes), when there is one.
        ari = None
        if target is not None and target.notna().any():
            known = target.notna().to_numpy()
            ari = float(adjusted_rand_score(target[known].astype(str), labels[known]))
        centroids = None
        if hasattr(model, "cluster_centers_"):
            centroids = pca.transform(model.cluster_centers_).tolist()
        results.append(
            ClusterResult(
                name=algo.name,
                params=algo.params,
                labels=labels.tolist(),
                n_clusters=len(set(labels) - {-1}),
                n_noise=int((labels == -1).sum()),
                sizes={str(k): v for k, v in sorted(Counter(labels.tolist()).items())},
                silhouette=silhouette,
                davies_bouldin=davies_bouldin,
                calinski_harabasz=calinski,
                ari=ari,
                centroids=centroids,
                train_ms=train_ms,
            )
        )

    # A model that calls most points noise is scored on a few points only, so it cannot win.
    scored = [r for r in results if r.silhouette is not None and r.n_noise <= len(x) / 2]
    best = max(scored, key=lambda r: r.silhouette).name if scored else None
    return ClusterResponse(
        features=features,
        points=points.tolist(),
        explained_variance=pca.explained_variance_ratio_.tolist(),
        results=results,
        best=best,
    )


def elbow(req: ElbowRequest) -> list[ElbowPoint]:
    x, _, _ = prepare(req.dataset, req.scale)
    k_max = min(req.k_max, len(x) - 1)
    out = []
    for k in range(1, k_max + 1):
        model = KMeans(n_clusters=k, random_state=42, n_init="auto").fit(x)
        silhouette = float(silhouette_score(x, model.labels_)) if k >= 2 else None
        out.append(ElbowPoint(k=k, inertia=float(model.inertia_), silhouette=silhouette))
    return out


def dendrogram(req: DendrogramRequest) -> DendrogramResponse:
    x, _, _ = prepare(req.dataset, req.scale)
    tree = linkage(x, method=req.linkage)
    # Show only the last 30 merges, a full tree of 3000 leaves is unreadable.
    data = scipy_dendrogram(tree, no_plot=True, truncate_mode="lastp", p=30)
    return DendrogramResponse(icoord=data["icoord"], dcoord=data["dcoord"], leaves=data["ivl"])
