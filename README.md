# model-compare

A simple app to compare machine learning models (classification and clustering) on the same data.

## Features
- Load a built-in dataset (Iris, Wine, Breast cancer, Moons) or upload a CSV or ARFF file
- **Classification**: KNN, Decision Tree, Naive Bayes. Metrics: accuracy, precision, recall, F1, confusion matrix
- **Clustering**: K-Means, AGNES (hierarchical), DBSCAN. Metrics: silhouette, Davies-Bouldin, Calinski-Harabasz, ARI
- Charts: 2D/3D scatter with centroids, elbow curve, dendrogram, histograms
- The best model is shown at the top, and a table compares all of them

## Stack
- `backend/`: FastAPI + scikit-learn
- `frontend/`: React + Vite + Tailwind + Plotly

## Run (development)
Backend, in one terminal:
```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Frontend, in a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## Run (demo, one command)
Build the frontend once, then the backend serves it:
```bash
cd frontend && npm install && npm run build
cd ../backend && uv run uvicorn app.main:app --port 8000
```

Open http://localhost:8000

## Tests
```bash
cd backend
uv run pytest
```

## Report
The project report (French) is in `report/rapport.pdf`. Source: `report/rapport.typ`.
