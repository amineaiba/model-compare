import { useRef } from 'react'
import type { Dataset, DatasetInfo } from '../api'
import type { Mode } from '../lib/algorithms'
import { Card, Label, Select, Spinner } from './ui'

export function DataPanel({ mode, builtins, sourceId, dataset, loading, onPick, onUpload, onTarget }: {
  mode: Mode
  builtins: DatasetInfo[]
  sourceId: string | null
  dataset: Dataset | null
  loading: boolean
  onPick: (id: string) => void
  onUpload: (file: File) => void
  onTarget: (target: string | null) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const targetOptions = [
    ...(mode === 'clustering' ? [{ value: '', label: 'None (use all columns)' }] : []),
    ...(dataset?.columns.map((c) => ({ value: c, label: c })) ?? []),
  ]

  return (
    <Card title="Data" step="01" action={loading ? <Spinner /> : null}>
      <fieldset>
        <legend className="sr-only">Built-in datasets</legend>
        <div className="grid grid-cols-2 gap-2">
          {builtins.map((d) => {
            const active = sourceId === d.id
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                title={d.description}
                onClick={() => onPick(d.id)}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors duration-200 ${
                  active ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-line hover:border-line-strong hover:bg-canvas'
                }`}
              >
                <span className={`block text-sm font-medium ${active ? 'text-primary' : ''}`}>{d.name}</span>
                <span className="block font-mono text-[11px] text-muted">
                  {d.n_rows} × {d.n_features}
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <input
        ref={fileInput}
        type="file"
        accept=".csv,.arff,.txt"
        className="sr-only"
        aria-label="Upload a CSV or ARFF file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onUpload(file)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        className={`mt-2 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed text-sm transition-colors duration-200 ${
          sourceId === 'upload' ? 'border-primary bg-primary-soft text-primary' : 'border-line-strong text-muted hover:border-primary hover:text-primary'
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
        </svg>
        {sourceId === 'upload' && dataset ? dataset.name : 'Upload CSV or ARFF'}
      </button>

      {dataset && (
        <div className="mt-4">
          <Label htmlFor="target">{mode === 'classification' ? 'Target (class column)' : 'Column to leave out'}</Label>
          <Select
            id="target"
            value={dataset.target ?? ''}
            options={targetOptions}
            onChange={(v) => onTarget(v || null)}
          />
        </div>
      )}
    </Card>
  )
}
