export type Cell = number | string | null
export type ParamValue = number | string | null
export type Params = Record<string, ParamValue>

export interface Dataset {
  name: string
  columns: string[]
  rows: Cell[][]
  target: string | null
}

export interface DatasetInfo {
  id: string
  name: string
  description: string
  n_rows: number
  n_features: number
  target: string
}

export interface AlgoConfig {
  name: string
  params: Params
}

export interface ClassifyResult {
  name: string
  params: Params
  accuracy: number
  precision: number
  recall: number
  f1: number
  confusion_matrix: number[][]
  train_ms: number
}

export interface ClassifyResponse {
  labels: string[]
  features: string[]
  n_train: number
  n_test: number
  results: ClassifyResult[]
  best: string
}

export interface ClusterResult {
  name: string
  params: Params
  labels: number[]
  n_clusters: number
  n_noise: number
  sizes: Record<string, number>
  silhouette: number | null
  davies_bouldin: number | null
  calinski_harabasz: number | null
  ari: number | null
  centroids: number[][] | null
  train_ms: number
}

export interface ClusterResponse {
  features: string[]
  points: number[][]
  explained_variance: number[]
  results: ClusterResult[]
  best: string | null
}

export interface ElbowPoint {
  k: number
  inertia: number
  silhouette: number | null
}

export interface DendrogramResponse {
  icoord: number[][]
  dcoord: number[][]
  leaves: string[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, init)
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?')
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(body?.error?.message ?? `Request failed (${res.status}).`)
  }
  return body as T
}

const post = <T>(path: string, data: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const api = {
  datasets: () => request<DatasetInfo[]>('/api/datasets'),
  dataset: (id: string) => request<Dataset>(`/api/datasets/${id}`),
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<Dataset>('/api/datasets/upload', { method: 'POST', body: form })
  },
  classify: (dataset: Dataset, algorithms: AlgoConfig[], testSize: number, scale: boolean) =>
    post<ClassifyResponse>('/api/classify', { dataset, algorithms, test_size: testSize, scale }),
  cluster: (dataset: Dataset, algorithms: AlgoConfig[], scale: boolean) =>
    post<ClusterResponse>('/api/cluster', { dataset, algorithms, scale }),
  elbow: (dataset: Dataset, scale: boolean) =>
    post<ElbowPoint[]>('/api/cluster/elbow', { dataset, scale, k_max: 10 }),
  dendrogram: (dataset: Dataset, scale: boolean, linkage: string) =>
    post<DendrogramResponse>('/api/cluster/dendrogram', { dataset, scale, linkage }),
}
