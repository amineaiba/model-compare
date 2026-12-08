import { useEffect, useRef, useState } from 'react'
import { api, type ClassifyResponse, type ClusterResponse, type Dataset, type DatasetInfo, type DendrogramResponse, type ElbowPoint } from './api'
import { AlgorithmPanel, type AlgoState } from './components/AlgorithmPanel'
import { ClassificationResults } from './components/ClassificationResults'
import { ClusteringResults } from './components/ClusteringResults'
import { DataPanel } from './components/DataPanel'
import { DataPreview } from './components/DataPreview'
import { Card, ErrorBox, Range, Segmented, Spinner } from './components/ui'
import { ALGORITHMS, defaultParams, type Mode } from './lib/algorithms'

const initialAlgos = () =>
  Object.fromEntries(
    [...ALGORITHMS.classification, ...ALGORITHMS.clustering].map((a) => [a.id, { enabled: true, params: defaultParams(a) }]),
  ) as Record<string, AlgoState>

interface ClusterRun {
  result: ClusterResponse
  elbow: ElbowPoint[] | null
  dendrogram: DendrogramResponse | null
  linkage: string
}

export default function App() {
  const [mode, setMode] = useState<Mode>('classification')
  const [builtins, setBuiltins] = useState<DatasetInfo[]>([])
  const [sourceId, setSourceId] = useState<string | null>(null)
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [algos, setAlgos] = useState(initialAlgos)
  const [testSize, setTestSize] = useState(0.3)
  const [scale, setScale] = useState(true)
  const [classify, setClassify] = useState<ClassifyResponse | null>(null)
  const [cluster, setCluster] = useState<ClusterRun | null>(null)
  const [dataLoading, setDataLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const runId = useRef(0)

  const clearResults = () => {
    runId.current++
    setClassify(null)
    setCluster(null)
    setRunning(false)
  }

  const loadDataset = async (id: string, load: () => Promise<Dataset>) => {
    setDataLoading(true)
    setError(null)
    try {
      const data = await load()
      clearResults()
      setDataset(data)
      setSourceId(id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setDataLoading(false)
    }
  }

  useEffect(() => {
    api.datasets().then(setBuiltins).catch((e: Error) => setError(e.message))
    loadDataset('iris', () => api.dataset('iris'))
  }, [])

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    // Classification always needs a target. Default to the last column.
    if (next === 'classification' && dataset && !dataset.target) {
      setDataset({ ...dataset, target: dataset.columns[dataset.columns.length - 1] })
      clearResults()
    }
  }

  const specs = ALGORITHMS[mode]
  const chosen = specs.filter((s) => algos[s.id].enabled).map((s) => ({ name: s.id, params: algos[s.id].params }))
  const canRun = !!dataset && chosen.length > 0 && (mode === 'clustering' || !!dataset.target) && !running

  const run = async () => {
    if (!dataset || !canRun) return
    const id = ++runId.current
    setRunning(true)
    setError(null)
    try {
      if (mode === 'classification') {
        const res = await api.classify(dataset, chosen, testSize, scale)
        if (id === runId.current) setClassify(res)
      } else {
        const linkage = String(algos.agnes.params.linkage)
        const res = await api.cluster(dataset, chosen, scale)
        if (id !== runId.current) return
        setCluster({ result: res, elbow: null, dendrogram: null, linkage })
        setRunning(false)
        // Extra charts load after the main result, so the page shows up fast.
        const [elbow, dendrogram] = await Promise.all([api.elbow(dataset, scale), api.dendrogram(dataset, scale, linkage)])
        if (id === runId.current) setCluster((c) => c && { ...c, elbow, dendrogram })
      }
    } catch (e) {
      if (id === runId.current) setError((e as Error).message)
    } finally {
      if (id === runId.current) setRunning(false)
    }
  }

  const targetIdx = dataset?.target ? dataset.columns.indexOf(dataset.target) : -1
  const clusterBest = cluster?.result.results.find((r) => r.name === (cluster.result.best ?? cluster.result.results[0].name))
  const groups =
    mode === 'clustering' && clusterBest
      ? clusterBest.labels
      : targetIdx >= 0 && dataset
        ? dataset.rows.map((r) => (r[targetIdx] === null ? null : String(r[targetIdx])))
        : null
  const groupName = mode === 'clustering' && clusterBest ? 'cluster (best model)' : 'class'
  const hasResult = mode === 'classification' ? !!classify : !!cluster

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" className="size-8" />
            <div>
              <h1 className="text-base font-semibold leading-tight">model-compare</h1>
              <p className="text-xs text-muted">Run several models on the same data and see which one wins.</p>
            </div>
          </div>
          <Segmented
            label="Task"
            value={mode}
            onChange={switchMode}
            options={[
              { value: 'classification', label: 'Classification' },
              { value: 'clustering', label: 'Clustering' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 md:px-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="space-y-4 lg:sticky lg:top-[81px] lg:max-h-[calc(100dvh-97px)] lg:overflow-y-auto lg:pb-2">
          <DataPanel
            mode={mode}
            builtins={builtins}
            sourceId={sourceId}
            dataset={dataset}
            loading={dataLoading}
            onPick={(id) => loadDataset(id, () => api.dataset(id))}
            onUpload={(file) => loadDataset('upload', () => api.upload(file))}
            onTarget={(target) => {
              if (dataset) setDataset({ ...dataset, target })
              clearResults()
            }}
          />

          <AlgorithmPanel specs={specs} state={algos} onChange={(id, next) => setAlgos((a) => ({ ...a, [id]: next }))} />

          <Card title="3. Settings">
            <div className="space-y-4">
              {mode === 'classification' && (
                <Range id="test-size" label="Test set size" value={testSize} min={0.1} max={0.5} step={0.05} onChange={setTestSize} />
              )}
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span>
                  <span className="block text-sm font-medium">Scale features</span>
                  <span className="block text-xs text-muted">Standardize each column (mean 0, std 1).</span>
                </span>
                <input type="checkbox" checked={scale} onChange={(e) => setScale(e.target.checked)} className="size-4 cursor-pointer accent-primary" />
              </label>
            </div>
          </Card>

          <div className="sticky bottom-0 bg-canvas pb-1 pt-2">
          <button
            type="button"
            onClick={run}
            disabled={!canRun}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {running && <Spinner />}
            {running ? 'Running…' : `Compare ${chosen.length} model${chosen.length === 1 ? '' : 's'}`}
          </button>
          {chosen.length === 0 && <p className="mt-2 text-center text-xs text-muted">Pick at least one algorithm.</p>}
          </div>
        </aside>

        <div className="min-w-0 space-y-5" aria-live="polite">
          {error && <ErrorBox message={error} />}

          {mode === 'classification' && classify && <ClassificationResults key={JSON.stringify(classify.results.map((r) => r.name))} data={classify} />}
          {mode === 'clustering' && cluster && (
            <ClusteringResults
              key={cluster.result.results.map((r) => r.name).join()}
              data={cluster.result}
              elbow={cluster.elbow}
              dendrogram={cluster.dendrogram}
              dendrogramLinkage={cluster.linkage}
            />
          )}

          {!hasResult && dataset && (
            <div className="rounded-xl border border-dashed border-slate-300 px-5 py-4 text-sm text-muted">
              Pick your algorithms on the left, then press <span className="font-medium text-ink">Compare</span>. The results show up here.
            </div>
          )}

          {dataset && <DataPreview key={`${dataset.name}-${dataset.target}`} dataset={dataset} groups={groups} groupName={groupName} />}
        </div>
      </main>
    </div>
  )
}
