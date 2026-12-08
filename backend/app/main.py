from pathlib import Path

from fastapi import FastAPI, UploadFile
from fastapi.staticfiles import StaticFiles

from app.errors import DataError, register_error_handlers
from app.schemas import (
    ClassifyRequest,
    ClassifyResponse,
    ClusterRequest,
    ClusterResponse,
    Dataset,
    DatasetInfo,
    DendrogramRequest,
    DendrogramResponse,
    ElbowPoint,
    ElbowRequest,
)
from app.services import classification, clustering, datasets

MAX_UPLOAD_BYTES = 5 * 1024 * 1024

app = FastAPI(title="model-compare")
register_error_handlers(app)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/datasets")
def list_datasets() -> list[DatasetInfo]:
    return datasets.list_builtin()


@app.get("/api/datasets/{dataset_id}")
def get_dataset(dataset_id: str) -> Dataset:
    return datasets.get_builtin(dataset_id)


@app.post("/api/datasets/upload")
async def upload_dataset(file: UploadFile) -> Dataset:
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise DataError("The file is too big. The limit is 5 MB.")
    return datasets.parse_upload(file.filename or "dataset.csv", content)


@app.post("/api/classify")
def classify(req: ClassifyRequest) -> ClassifyResponse:
    return classification.classify(req)


@app.post("/api/cluster")
def cluster(req: ClusterRequest) -> ClusterResponse:
    return clustering.cluster(req)


@app.post("/api/cluster/elbow")
def elbow(req: ElbowRequest) -> list[ElbowPoint]:
    return clustering.elbow(req)


@app.post("/api/cluster/dendrogram")
def dendrogram(req: DendrogramRequest) -> DendrogramResponse:
    return clustering.dendrogram(req)


# Serve the built frontend, so the demo runs with one command.
dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
