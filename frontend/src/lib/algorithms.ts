import type { Params } from '../api'

export type Mode = 'classification' | 'clustering'

export type ParamSpec =
  | { key: string; label: string; kind: 'range'; min: number; max: number; step: number; default: number }
  | { key: string; label: string; kind: 'select'; options: string[]; default: string }

export interface AlgoSpec {
  id: string
  label: string
  short: string
  description: string
  /** Identity color, the same in the sidebar, the ranking and the charts. */
  color: string
  params: ParamSpec[]
}

export const ALGORITHMS: Record<Mode, AlgoSpec[]> = {
  classification: [
    {
      id: 'knn',
      label: 'K-Nearest Neighbors',
      short: 'KNN',
      description: 'Votes with the k closest training points.',
      color: '#5b5bd6',
      params: [
        { key: 'n_neighbors', label: 'Neighbors (k)', kind: 'range', min: 1, max: 25, step: 1, default: 5 },
        { key: 'weights', label: 'Weights', kind: 'select', options: ['uniform', 'distance'], default: 'uniform' },
      ],
    },
    {
      id: 'naive_bayes',
      label: 'Naive Bayes',
      short: 'Bayes',
      description: 'Uses probabilities, one feature at a time.',
      color: '#0d9488',
      params: [],
    },
  ],
  clustering: [
    {
      id: 'kmeans',
      label: 'K-Means',
      short: 'K-Means',
      description: 'Moves k centers until each point is near one.',
      color: '#5b5bd6',
      params: [{ key: 'n_clusters', label: 'Clusters (k)', kind: 'range', min: 2, max: 10, step: 1, default: 3 }],
    },
    {
      id: 'kmedoids',
      label: 'K-Medoids',
      short: 'K-Medoids',
      description: 'Like K-Means, but each center is a real point.',
      color: '#8b5cf6',
      params: [{ key: 'n_clusters', label: 'Clusters (k)', kind: 'range', min: 2, max: 10, step: 1, default: 3 }],
    },
    {
      id: 'agnes',
      label: 'AGNES (hierarchical)',
      short: 'AGNES',
      description: 'Merges the two closest groups, again and again.',
      color: '#0d9488',
      params: [
        { key: 'n_clusters', label: 'Clusters (k)', kind: 'range', min: 2, max: 10, step: 1, default: 3 },
        { key: 'linkage', label: 'Linkage', kind: 'select', options: ['ward', 'complete', 'average', 'single'], default: 'ward' },
      ],
    },
    {
      id: 'diana',
      label: 'DIANA (hierarchical)',
      short: 'DIANA',
      description: 'Starts with one group and splits it, again and again.',
      color: '#0284c7',
      params: [{ key: 'n_clusters', label: 'Clusters (k)', kind: 'range', min: 2, max: 10, step: 1, default: 3 }],
    },
    {
      id: 'dbscan',
      label: 'DBSCAN',
      short: 'DBSCAN',
      description: 'Finds dense areas. Points alone become noise.',
      color: '#e11d48',
      params: [
        { key: 'eps', label: 'Radius (eps)', kind: 'range', min: 0.05, max: 3, step: 0.05, default: 0.3 },
        { key: 'min_samples', label: 'Min points', kind: 'range', min: 2, max: 20, step: 1, default: 5 },
      ],
    },
  ],
}

export const ALL_ALGORITHMS = [...ALGORITHMS.classification, ...ALGORITHMS.clustering]

export function algoSpec(id: string): AlgoSpec {
  return ALL_ALGORITHMS.find((a) => a.id === id)!
}

export function defaultParams(spec: AlgoSpec): Params {
  return Object.fromEntries(spec.params.map((p) => [p.key, p.default]))
}

/** One color per cluster or class. Mid tones, so they read on light and dark backgrounds. */
export const PALETTE = ['#5b5bd6', '#d97706', '#0d9488', '#db2777', '#8b5cf6', '#0284c7', '#65a30d', '#dc2626', '#78716c', '#ca8a04']
export const NOISE_COLOR = '#a8a59c'

export const colorFor = (i: number) => PALETTE[i % PALETTE.length]
