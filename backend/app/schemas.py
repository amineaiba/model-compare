from typing import Literal

from pydantic import BaseModel, Field

Cell = float | int | str | None
ParamValue = float | int | str | None


class Dataset(BaseModel):
    name: str = "dataset"
    columns: list[str] = Field(min_length=2)
    rows: list[list[Cell]] = Field(min_length=10)
    target: str | None = None


class DatasetInfo(BaseModel):
    id: str
    name: str
    description: str
    n_rows: int
    n_features: int
    target: str


class AlgoConfig(BaseModel):
    name: str
    params: dict[str, ParamValue] = {}


class ClassifyRequest(BaseModel):
    dataset: Dataset
    algorithms: list[AlgoConfig] = Field(min_length=1)
    test_size: float = Field(0.3, ge=0.1, le=0.5)
    scale: bool = True


class ClassifyResult(BaseModel):
    name: str
    params: dict[str, ParamValue]
    accuracy: float
    precision: float
    recall: float
    f1: float
    confusion_matrix: list[list[int]]
    train_ms: float


class ClassifyResponse(BaseModel):
    labels: list[str]
    features: list[str]
    n_train: int
    n_test: int
    results: list[ClassifyResult]
    best: str


class ClusterRequest(BaseModel):
    dataset: Dataset
    algorithms: list[AlgoConfig] = Field(min_length=1)
    scale: bool = True


class ClusterResult(BaseModel):
    name: str
    params: dict[str, ParamValue]
    labels: list[int]
    n_clusters: int
    n_noise: int
    sizes: dict[str, int]
    silhouette: float | None
    davies_bouldin: float | None
    calinski_harabasz: float | None
    ari: float | None
    centroids: list[list[float]] | None
    train_ms: float


class ClusterResponse(BaseModel):
    features: list[str]
    points: list[list[float]]
    explained_variance: list[float]
    results: list[ClusterResult]
    best: str | None


class ElbowRequest(BaseModel):
    dataset: Dataset
    scale: bool = True
    k_max: int = Field(10, ge=2, le=20)


class ElbowPoint(BaseModel):
    k: int
    inertia: float
    silhouette: float | None


class DendrogramRequest(BaseModel):
    dataset: Dataset
    scale: bool = True
    linkage: Literal["ward", "complete", "average", "single"] = "ward"


class DendrogramResponse(BaseModel):
    icoord: list[list[float]]
    dcoord: list[list[float]]
    leaves: list[str]
