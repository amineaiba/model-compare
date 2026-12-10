import type { Params } from '../api'
import type { AlgoSpec } from '../lib/algorithms'
import { Card, Range, Select } from './ui'

export interface AlgoState {
  enabled: boolean
  params: Params
}

export function AlgorithmPanel({ specs, state, onChange }: {
  specs: AlgoSpec[]
  state: Record<string, AlgoState>
  onChange: (id: string, next: AlgoState) => void
}) {
  return (
    <Card title="Algorithms" step="02">
      <ul className="space-y-2">
        {specs.map((spec) => {
          const s = state[spec.id]
          return (
            <li key={spec.id} className={`rounded-lg border p-3 transition-colors duration-200 ${s.enabled ? 'border-line' : 'border-dashed border-line bg-canvas opacity-75'}`}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => onChange(spec.id, { ...s, enabled: e.target.checked })}
                  className="mt-0.5 size-4 cursor-pointer accent-primary"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: spec.color }} />
                    {spec.label}
                  </span>
                  <span className="block text-xs text-muted">{spec.description}</span>
                </span>
              </label>
              {spec.params.length > 0 && (
                <div className="mt-3 space-y-3 pl-7">
                  {spec.params.map((p) => {
                    const id = `${spec.id}-${p.key}`
                    const set = (v: number | string) => onChange(spec.id, { ...s, params: { ...s.params, [p.key]: v } })
                    return p.kind === 'range' ? (
                      <Range key={p.key} id={id} label={p.label} value={Number(s.params[p.key])} min={p.min} max={p.max} step={p.step} onChange={set} disabled={!s.enabled} />
                    ) : (
                      <div key={p.key} className="flex items-center justify-between gap-3">
                        <label htmlFor={id} className="text-xs font-medium text-muted">{p.label}</label>
                        <div className="w-32">
                          <Select id={id} value={String(s.params[p.key])} options={p.options.map((o) => ({ value: o, label: o }))} onChange={set} disabled={!s.enabled} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
