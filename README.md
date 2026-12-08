# model-compare

A simple app to compare machine learning models (classification and clustering) on the same data.

## Features
- Load a CSV file or a built-in dataset
- Run K-Means, DBSCAN, and hierarchical clustering
- See the clusters, the elbow curve, and the dendrogram
- Compare metrics in one table (silhouette, Davies-Bouldin, Calinski-Harabasz)

## Run
```bash
uv sync
uv run streamlit run app.py
```
