import time

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier

from app.errors import DataError
from app.schemas import ClassifyRequest, ClassifyResponse, ClassifyResult
from app.services.datasets import prepare

MODELS = {
    "knn": KNeighborsClassifier,
    "naive_bayes": GaussianNB,
}


def build_model(models: dict, name: str, params: dict):
    if name not in models:
        raise DataError(f"Unknown algorithm '{name}'. Choose from: {', '.join(models)}.")
    try:
        return models[name](**params)
    except (TypeError, ValueError) as exc:
        raise DataError(f"Bad parameter for {name}: {exc}") from exc


def classify(req: ClassifyRequest) -> ClassifyResponse:
    if not req.dataset.target:
        raise DataError("Classification needs a target column.")
    x, features, target = prepare(req.dataset, req.scale)
    known = target.notna().to_numpy()
    x, y = x[known], target[known].astype(str).to_numpy()

    classes, counts = np.unique(y, return_counts=True)
    if len(classes) < 2:
        raise DataError("The target column needs at least 2 classes.")
    # A number column with many values is a measure, not a class (for example "sepal length").
    if len(classes) > 20 and pd.to_numeric(pd.Series(y), errors="coerce").notna().all():
        raise DataError(
            f"'{req.dataset.target}' looks like a number column ({len(classes)} values). "
            "Pick a column with classes as the target."
        )
    if len(classes) > 50:
        raise DataError(
            f"The target has {len(classes)} classes. Pick a column with classes, not numbers."
        )
    stratify = y if min(counts) >= 2 else None
    x_train, x_test, y_train, y_test = train_test_split(
        x, y, test_size=req.test_size, random_state=42, stratify=stratify
    )

    labels = [str(c) for c in classes]
    results = []
    for algo in req.algorithms:
        model = build_model(MODELS, algo.name, algo.params)
        start = time.perf_counter()
        try:
            model.fit(x_train, y_train)
            train_ms = (time.perf_counter() - start) * 1000
            pred = model.predict(x_test)
        except ValueError as exc:
            raise DataError(f"{algo.name}: {exc}") from exc
        precision, recall, f1, _ = precision_recall_fscore_support(
            y_test, pred, average="macro", zero_division=0
        )
        results.append(
            ClassifyResult(
                name=algo.name,
                params=algo.params,
                accuracy=accuracy_score(y_test, pred),
                precision=precision,
                recall=recall,
                f1=f1,
                confusion_matrix=confusion_matrix(y_test, pred, labels=labels).tolist(),
                train_ms=train_ms,
            )
        )

    best = max(results, key=lambda r: (r.f1, r.accuracy))
    return ClassifyResponse(
        labels=labels,
        features=features,
        n_train=len(y_train),
        n_test=len(y_test),
        results=results,
        best=best.name,
    )
