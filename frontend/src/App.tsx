import { useEffect, useRef, useState } from 'react'
import { api, type ClassifyResponse, type ClusterResponse, type Dataset, type DatasetInfo, type DendrogramResponse, type ElbowPoint } from './api'
import { AlgorithmPanel, type AlgoState } from './components/AlgorithmPanel'
import { ClassificationResults } from './components/ClassificationResults'
import { ClusteringResults } from './components/ClusteringResults'
import { DataPanel } from './components/DataPanel'
import { DataPreview } from './components/DataPreview'
import { PendingHero } from './components/common'
import { Card, ErrorBox, Range, Spinner } from './components/ui'
import { ALGORITHMS, defaultParams, type Mode } from './lib/algorithms'
import { setTheme, useTheme } from './lib/theme'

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
  const theme = useTheme()
  const panels = useRef<HTMLDivElement>(null)
  const [moreBelow, setMoreBelow] = useState(false)
  // Fade the bottom of the panels only while there is more to scroll.
  const checkMore = () => {
    const el = panels.current
    if (el) setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 4)
  }
  useEffect(() => {
    checkMore()
    window.addEventListener('resize', checkMore)
    return () => window.removeEventListener('resize', checkMore)
  })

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
      <header className="z-10 bg-chrome text-white lg:sticky lg:top-0">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" className="size-8" />
            <div>
              <h1 className="font-mono text-[15px] font-semibold leading-tight tracking-tight">model-compare</h1>
              <p className="text-xs text-white/60">Same data, several models, one winner.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Task" className="flex rounded-lg bg-white/10 p-0.5">
            {([
              ['classification', 'Classification', 'supervised'],
              ['clustering', 'Clustering', 'unsupervised'],
            ] as const).map(([value, label, hint]) => (
              <button
                key={value}
                role="tab"
                aria-selected={mode === value}
                onClick={() => switchMode(value)}
                className={`min-h-10 cursor-pointer rounded-md px-3.5 text-left transition-colors duration-200 ${
                  mode === value ? 'bg-white text-[#16181d]' : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="block text-[13px] font-semibold leading-tight">{label}</span>
                <span className={`block font-mono text-[10px] leading-tight ${mode === value ? 'text-[#6b6f76]' : 'text-white/50'}`}>{hint}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="grid size-11 cursor-pointer place-items-center rounded-lg text-white/70 transition-colors duration-200 hover:bg-white/10 hover:text-white"
          >
            {theme === 'dark' ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
              </svg>
            )}
          </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 md:px-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3 lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-104px)]">
          {/* The panels scroll; the Compare button sits under them and never covers a setting. */}
          <div className="relative lg:flex lg:min-h-0 lg:flex-col">
          <div ref={panels} onScroll={checkMore} className="space-y-4 lg:-mr-2 lg:min-h-0 lg:overflow-y-auto lg:pr-2">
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

          <Card title="Settings" step="03">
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
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 hidden h-12 bg-gradient-to-t from-canvas to-transparent transition-opacity duration-200 lg:block ${moreBelow ? 'opacity-100' : 'opacity-0'}`}
          />
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={run}
              disabled={!canRun}
              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] bg-primary px-5 text-sm font-semibold text-on-primary shadow-[0_6px_16px_-6px_rgba(67,56,202,0.6)] transition-colors duration-200 hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-line-strong disabled:shadow-none"
            >
              <span className="flex items-center gap-2">
                {running && <Spinner />}
                {running ? 'Running…' : chosen.length === 0 ? 'Pick an algorithm first' : `Compare ${chosen.length} model${chosen.length === 1 ? '' : 's'}`}
              </span>
              {!running && (
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
                  <path d="M4 10h10.2l-3.6-3.6L12 5l6 5-6 5-1.4-1.4 3.6-3.6H4z" />
                </svg>
              )}
            </button>
          </div>
        </aside>

        <div className="min-w-0 space-y-5" aria-live="polite">
          {error && <ErrorBox message={error} />}

          {!hasResult && dataset && (
            <PendingHero names={chosen.map((c) => c.name)} metric={mode === 'classification' ? 'F1 score' : 'silhouette'} running={running} />
          )}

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

          {dataset && <DataPreview key={`${dataset.name}-${dataset.target}`} dataset={dataset} groups={groups} groupName={groupName} />}
        </div>
      </main>
    </div>
  )
}
