import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


@pytest.fixture(scope="module")
def iris() -> dict:
    return client.get("/api/datasets/iris").json()


@pytest.fixture(scope="module")
def moons() -> dict:
    return client.get("/api/datasets/moons").json()


def test_list_datasets():
    res = client.get("/api/datasets")
    assert res.status_code == 200
    ids = {d["id"] for d in res.json()}
    assert ids == {"iris", "wine", "breast_cancer", "moons"}


def test_get_dataset(iris):
    assert iris["target"] == "target"
    assert len(iris["rows"]) == 150
    assert len(iris["columns"]) == 5


def test_unknown_dataset_uses_error_shape():
    res = client.get("/api/datasets/nope")
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "bad_data"


def test_classify_all_models(iris):
    res = client.post(
        "/api/classify",
        json={
            "dataset": iris,
            "algorithms": [
                {"name": "knn", "params": {"n_neighbors": 5}},
                {"name": "naive_bayes"},
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["n_test"] == 45
    assert body["labels"] == ["setosa", "versicolor", "virginica"]
    assert body["best"] in {"knn", "naive_bayes"}
    for r in body["results"]:
        assert r["accuracy"] > 0.85
        assert sum(map(sum, r["confusion_matrix"])) == 45


def test_classify_number_target_is_400(iris):
    res = client.post(
        "/api/classify",
        json={"dataset": {**iris, "target": "sepal length (cm)"}, "algorithms": [{"name": "knn"}]},
    )
    assert res.status_code == 400
    assert "number column" in res.json()["error"]["message"]


def test_unreadable_upload_has_a_reason():
    junk = bytes(range(256)) * 2
    res = client.post("/api/datasets/upload", files={"file": ("x.arff", junk, "text/plain")})
    assert res.status_code == 400
    assert not res.json()["error"]["message"].endswith(": ")


def test_classify_bad_param_is_400(iris):
    res = client.post(
        "/api/classify",
        json={"dataset": iris, "algorithms": [{"name": "knn", "params": {"n_neighbors": 0}}]},
    )
    assert res.status_code == 400


def test_classify_unknown_algorithm_is_400(iris):
    res = client.post("/api/classify", json={"dataset": iris, "algorithms": [{"name": "svm"}]})
    assert res.status_code == 400
    assert "Unknown algorithm" in res.json()["error"]["message"]


def test_classify_needs_target(iris):
    res = client.post(
        "/api/classify",
        json={"dataset": {**iris, "target": None}, "algorithms": [{"name": "knn"}]},
    )
    assert res.status_code == 400


def test_invalid_request_uses_error_shape(iris):
    res = client.post("/api/classify", json={"dataset": iris, "algorithms": [], "test_size": 0.9})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "invalid_request"


def test_cluster_all_models(moons):
    res = client.post(
        "/api/cluster",
        json={
            "dataset": moons,
            "algorithms": [
                {"name": "kmeans", "params": {"n_clusters": 2}},
                {"name": "agnes", "params": {"n_clusters": 2, "linkage": "single"}},
                {"name": "dbscan", "params": {"eps": 0.3, "min_samples": 5}},
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["points"]) == 300
    kmeans, agnes, dbscan = body["results"]
    assert kmeans["centroids"] is not None and len(kmeans["centroids"]) == 2
    assert agnes["centroids"] is None
    assert dbscan["n_clusters"] == 2
    assert sum(kmeans["sizes"].values()) == 300
    assert body["best"] in {"kmeans", "agnes", "dbscan"}
    # DBSCAN finds the two true moons, K-Means cuts them badly.
    assert dbscan["ari"] > 0.9 > kmeans["ari"]


def test_kmedoids_and_diana(iris):
    res = client.post(
        "/api/cluster",
        json={
            "dataset": iris,
            "algorithms": [
                {"name": "kmedoids", "params": {"n_clusters": 3}},
                {"name": "diana", "params": {"n_clusters": 3}},
            ],
        },
    )
    assert res.status_code == 200
    kmedoids, diana = res.json()["results"]
    for r in (kmedoids, diana):
        assert r["n_clusters"] == 3 and sum(r["sizes"].values()) == 150
        assert r["ari"] > 0.4  # close to the 3 real species
    # Medoids are real points, so they are drawn like K-Means centers.
    assert len(kmedoids["centroids"]) == 3
    assert diana["centroids"] is None


def test_kmedoids_bad_k_is_400(iris):
    res = client.post(
        "/api/cluster",
        json={"dataset": iris, "algorithms": [{"name": "kmedoids", "params": {"n_clusters": 1}}]},
    )
    assert res.status_code == 400


def test_mostly_noise_cannot_win(iris):
    # On Iris with eps=0.3, DBSCAN marks most points as noise. Its silhouette on the rest is high.
    res = client.post(
        "/api/cluster",
        json={
            "dataset": iris,
            "algorithms": [{"name": "kmeans"}, {"name": "dbscan", "params": {"eps": 0.3}}],
        },
    )
    kmeans, dbscan = res.json()["results"]
    assert dbscan["n_noise"] > 75 and dbscan["silhouette"] > kmeans["silhouette"]
    assert res.json()["best"] == "kmeans"


def test_cluster_without_target_has_no_ari(moons):
    res = client.post(
        "/api/cluster",
        json={"dataset": {**moons, "target": None}, "algorithms": [{"name": "kmeans"}]},
    )
    assert res.status_code == 200
    assert res.json()["results"][0]["ari"] is None


def test_cluster_one_cluster_has_no_scores(moons):
    res = client.post(
        "/api/cluster",
        json={"dataset": moons, "algorithms": [{"name": "dbscan", "params": {"eps": 50}}]},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["results"][0]["silhouette"] is None
    assert body["best"] is None


def test_elbow(iris):
    res = client.post("/api/cluster/elbow", json={"dataset": iris, "k_max": 6})
    assert res.status_code == 200
    points = res.json()
    assert [p["k"] for p in points] == [1, 2, 3, 4, 5, 6]
    assert points[0]["silhouette"] is None
    inertias = [p["inertia"] for p in points]
    assert inertias == sorted(inertias, reverse=True)


def test_dendrogram(iris):
    res = client.post("/api/cluster/dendrogram", json={"dataset": iris, "linkage": "ward"})
    assert res.status_code == 200
    body = res.json()
    assert len(body["leaves"]) == 30
    assert len(body["icoord"]) == len(body["dcoord"]) == 29


def test_upload_csv_with_semicolons_and_missing_values():
    lines = ["a;b;label"] + [
        f"{i};{'?' if i == 3 else i * 2};{'x' if i % 2 else 'y'}" for i in range(20)
    ]
    res = client.post(
        "/api/datasets/upload", files={"file": ("data.csv", "\n".join(lines), "text/csv")}
    )
    assert res.status_code == 200
    body = res.json()
    assert body["columns"] == ["a", "b", "label"]
    assert body["target"] == "label"
    assert body["rows"][3][1] is None


def test_upload_arff():
    rows = "\n".join(f"{i}.0,{i % 3}.5,{'yes' if i % 2 else 'no'}" for i in range(12))
    text = (
        "@relation t\n@attribute f1 numeric\n@attribute f2 numeric\n"
        "@attribute class {yes,no}\n@data\n" + rows
    )
    res = client.post("/api/datasets/upload", files={"file": ("t.arff", text, "text/plain")})
    assert res.status_code == 200
    body = res.json()
    assert body["name"] == "t"
    assert body["rows"][1][2] == "yes"


def test_upload_too_small_is_400():
    res = client.post("/api/datasets/upload", files={"file": ("x.csv", "a,b\n1,2", "text/csv")})
    assert res.status_code == 400


def test_uploaded_data_runs_end_to_end():
    lines = ["f1,f2,cls"] + [f"{i},{i % 5},{'a' if i < 15 else 'b'}" for i in range(30)]
    data = client.post(
        "/api/datasets/upload", files={"file": ("d.csv", "\n".join(lines), "text/csv")}
    ).json()
    res = client.post("/api/classify", json={"dataset": data, "algorithms": [{"name": "knn"}]})
    assert res.status_code == 200


def test_text_columns_are_one_hot_encoded():
    colors = ["red", "green", "blue"]
    rows = [[colors[i % 3], f"id{i}", i % 2, "yes" if i % 3 == 0 else "no"] for i in range(30)]
    data = {"columns": ["color", "name", "size", "label"], "rows": rows, "target": "label"}
    res = client.post("/api/classify", json={"dataset": data, "algorithms": [{"name": "knn"}]})
    assert res.status_code == 200
    body = res.json()
    # "name" has 30 different values, so it is dropped. "color" becomes 3 columns.
    assert body["features"] == ["size", "color=blue", "color=green", "color=red"]
    assert body["results"][0]["accuracy"] == 1.0


def test_no_usable_feature_is_400():
    rows = [[f"id{i}", "a" if i % 2 else "b"] for i in range(30)]
    data = {"columns": ["name", "label"], "rows": rows, "target": "label"}
    res = client.post("/api/classify", json={"dataset": data, "algorithms": [{"name": "knn"}]})
    assert res.status_code == 400
