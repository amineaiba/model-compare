"""K-Medoids and DIANA, written by hand (same code as TP2 and TP3). sklearn has neither."""

import numpy as np
from scipy.spatial.distance import pdist, squareform


class KMedoids:
    """Like K-Means, but each center is a real data point (the medoid)."""

    def __init__(self, n_clusters: int = 3, n_init: int = 10, max_iter: int = 100):
        if n_clusters < 2:
            raise ValueError("n_clusters must be at least 2.")
        self.n_clusters, self.n_init, self.max_iter = n_clusters, n_init, max_iter

    def _once(self, d: np.ndarray, rng: np.random.Generator) -> tuple[np.ndarray, float]:
        n, k = d.shape[0], self.n_clusters
        # k-medoids++ init: far points are more likely to be picked
        medoids = [int(rng.integers(n))]
        for _ in range(1, k):
            d2 = d[:, medoids].min(axis=1) ** 2
            medoids.append(
                int(rng.choice(n, p=d2 / d2.sum())) if d2.sum() else int(rng.integers(n))
            )
        medoids = np.array(medoids)
        for _ in range(self.max_iter):
            labels = d[:, medoids].argmin(axis=1)  # assign each point to its closest medoid
            new = medoids.copy()
            for c in range(k):  # new medoid = member with the smallest total distance to the others
                members = np.flatnonzero(labels == c)
                if members.size:
                    new[c] = members[d[np.ix_(members, members)].sum(axis=1).argmin()]
            if np.array_equal(new, medoids):
                break
            medoids = new
        labels = d[:, medoids].argmin(axis=1)
        return medoids, float(d[np.arange(n), medoids[labels]].sum())

    def fit_predict(self, x: np.ndarray) -> np.ndarray:
        if len(x) <= self.n_clusters:
            raise ValueError("Need more rows than clusters.")
        d = squareform(pdist(x))
        rng = np.random.default_rng(42)
        medoids, _ = min((self._once(d, rng) for _ in range(self.n_init)), key=lambda r: r[1])
        self.cluster_centers_ = x[medoids]
        return d[:, medoids].argmin(axis=1)


class Diana:
    """Divisive hierarchical clustering: start with one cluster and split it, top-down."""

    def __init__(self, n_clusters: int = 3):
        if n_clusters < 2:
            raise ValueError("n_clusters must be at least 2.")
        self.n_clusters = n_clusters

    @staticmethod
    def _split(d: np.ndarray, members: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        sub = d[np.ix_(members, members)]
        m = len(members)
        in_spl = np.zeros(m, dtype=bool)
        # the point with the highest average distance starts the splinter group
        in_spl[(sub.sum(axis=1) / (m - 1)).argmax()] = True
        to_spl = sub[:, in_spl].sum(axis=1)
        to_old = sub.sum(axis=1) - to_spl
        while (n_old := m - in_spl.sum()) > 1:
            diff = to_old / (n_old - 1) - to_spl / in_spl.sum()  # > 0: closer to the splinter group
            diff[in_spl] = -np.inf
            best = diff.argmax()
            if diff[best] <= 0:
                break
            in_spl[best] = True
            to_spl += sub[:, best]
            to_old -= sub[:, best]
        return members[~in_spl], members[in_spl]

    def fit_predict(self, x: np.ndarray) -> np.ndarray:
        if len(x) <= self.n_clusters:
            raise ValueError("Need more rows than clusters.")
        d = squareform(pdist(x))
        clusters = [np.arange(len(x))]
        while len(clusters) < self.n_clusters:
            # split the cluster with the biggest diameter
            splittable = [i for i, c in enumerate(clusters) if len(c) > 1]
            if not splittable:
                break
            i = max(splittable, key=lambda i: d[np.ix_(clusters[i], clusters[i])].max())
            clusters.extend(self._split(d, clusters.pop(i)))
        labels = np.empty(len(x), dtype=int)
        for i, c in enumerate(clusters):
            labels[c] = i
        return labels
