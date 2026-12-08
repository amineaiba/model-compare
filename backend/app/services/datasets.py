import io

import numpy as np
import pandas as pd
from scipy.io import arff
from sklearn import datasets as skd
from sklearn.preprocessing import StandardScaler

from app.errors import DataError
from app.schemas import Dataset, DatasetInfo

# shortcut: hard row cap keeps AGNES and silhouette (O(n^2)) fast; raise it with sampling if needed.
MAX_ROWS = 3000
MAX_COLUMNS = 60

BUILTIN = {
    "iris": ("Iris", "150 flowers, 4 measures, 3 species.", lambda: skd.load_iris(as_frame=True)),
    "wine": (
        "Wine",
        "178 wines, 13 chemical measures, 3 cultivars.",
        lambda: skd.load_wine(as_frame=True),
    ),
    "breast_cancer": (
        "Breast cancer",
        "569 tumors, 30 measures, benign or malignant.",
        lambda: skd.load_breast_cancer(as_frame=True),
    ),
    "moons": ("Moons", "300 points in two half-moons. Hard for K-Means.", None),
}


def _builtin_frame(dataset_id: str) -> pd.DataFrame:
    if dataset_id == "moons":
        x, y = skd.make_moons(n_samples=300, noise=0.07, random_state=0)
        return pd.DataFrame({"x1": x[:, 0], "x2": x[:, 1], "shape": y})
    bunch = BUILTIN[dataset_id][2]()
    frame = bunch.frame.copy()
    names = bunch.target_names
    frame["target"] = [str(names[i]) for i in frame["target"]]
    return frame


def _to_dataset(frame: pd.DataFrame, name: str) -> Dataset:
    frame = frame.astype(object).where(frame.notna(), None)
    return Dataset(
        name=name,
        columns=[str(c) for c in frame.columns],
        rows=frame.values.tolist(),
        target=str(frame.columns[-1]),
    )


def list_builtin() -> list[DatasetInfo]:
    infos = []
    for dataset_id, (name, description, _) in BUILTIN.items():
        frame = _builtin_frame(dataset_id)
        infos.append(
            DatasetInfo(
                id=dataset_id,
                name=name,
                description=description,
                n_rows=len(frame),
                n_features=frame.shape[1] - 1,
                target=str(frame.columns[-1]),
            )
        )
    return infos


def get_builtin(dataset_id: str) -> Dataset:
    if dataset_id not in BUILTIN:
        raise DataError(f"Unknown dataset '{dataset_id}'.")
    return _to_dataset(_builtin_frame(dataset_id), BUILTIN[dataset_id][0])


def parse_upload(filename: str, content: bytes) -> Dataset:
    text = content.decode("utf-8", errors="replace")
    try:
        if filename.lower().endswith(".arff"):
            data, _ = arff.loadarff(io.StringIO(text))
            frame = pd.DataFrame(data)
            for col in frame.select_dtypes(include=[object]).columns:
                frame[col] = frame[col].map(lambda v: v.decode() if isinstance(v, bytes) else v)
            frame = frame.replace("?", None)
        else:
            # sep=None lets pandas detect ',' or ';'
            frame = pd.read_csv(io.StringIO(text), sep=None, engine="python", na_values=["?"])
    except Exception as exc:
        raise DataError(f"Could not read the file: {exc}") from exc

    frame = frame.dropna(how="all")
    if len(frame) < 10 or frame.shape[1] < 2:
        raise DataError("The file needs at least 10 rows and 2 columns.")
    if frame.shape[1] > MAX_COLUMNS:
        raise DataError(f"Too many columns ({frame.shape[1]}). The limit is {MAX_COLUMNS}.")
    if len(frame) > MAX_ROWS:
        frame = frame.sample(MAX_ROWS, random_state=0)
    return _to_dataset(frame.reset_index(drop=True), filename.rsplit(".", 1)[0])


def prepare(dataset: Dataset, scale: bool) -> tuple[np.ndarray, list[str], pd.Series | None]:
    """Return numeric features (NaN filled with the mean), their names, and the target column."""
    try:
        frame = pd.DataFrame(dataset.rows, columns=dataset.columns)
    except ValueError as exc:
        raise DataError("Each row must have one value per column.") from exc
    if len(frame) > MAX_ROWS:
        raise DataError(f"Too many rows ({len(frame)}). The limit is {MAX_ROWS}.")
    target = None
    if dataset.target:
        if dataset.target not in frame.columns:
            raise DataError(f"Target column '{dataset.target}' does not exist.")
        target = frame.pop(dataset.target)

    features = frame.apply(pd.to_numeric, errors="coerce").dropna(axis=1, how="all")
    if features.shape[1] == 0:
        raise DataError("No numeric feature columns found.")
    features = features.fillna(features.mean())
    x = features.to_numpy(dtype=float)
    if scale:
        x = StandardScaler().fit_transform(x)
    return x, [str(c) for c in features.columns], target
