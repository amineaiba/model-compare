import type { Params } from '../api'
import { algoSpec } from '../lib/algorithms'
import { fmt, paramText } from '../lib/format'
import { BestBadge } from './ui'

export function Winner({ id, metric, value, note }: { id: string | null; metric: string; value: number | null; note: string }) {
  if (!id) {
    return (
      <div className="rounded-xl border border-line bg-surface px-5 py-4 text-sm text-muted">
        No model could be scored. Try other parameters (for example, a smaller DBSCAN radius).
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-best-soft px-5 py-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-best">Best model</p>
        <p className="mt-0.5 text-xl font-semibold">{algoSpec(id).label}</p>
        <p className="mt-0.5 text-xs text-muted">{note}</p>
      </div>
      <div className="text-right">
        <p className="font-mono text-3xl font-medium tabular-nums text-best">{fmt(value)}</p>
        <p className="text-xs text-muted">{metric}</p>
      </div>
    </div>
  )
}

export interface Column<R> {
  key: string
  label: string
  value: (r: R) => number | null
  better: 'high' | 'low' | null
  digits?: number
}

/** Comparison table. The best value in each scored column is bold. */
export function MetricTable<R extends { name: string; params: Params }>({ rows, columns, best }: {
  rows: R[]
  columns: Column<R>[]
  best: string | null
}) {
  const bestValue = (c: Column<R>) => {
    const vals = rows.map(c.value).filter((v): v is number => v !== null)
    if (!c.better || vals.length < 2) return null
    return c.better === 'high' ? Math.max(...vals) : Math.min(...vals)
  }
  const bests = columns.map(bestValue)

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">Algorithm</th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="px-3 py-2 text-right font-medium">
                {c.label}
                {c.better && <span className="ml-1 text-slate-400" aria-label={c.better === 'high' ? 'higher is better' : 'lower is better'}>{c.better === 'high' ? '↑' : '↓'}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={`border-b border-line last:border-0 ${r.name === best ? 'bg-best-soft/60' : ''}`}>
              <th scope="row" className="py-3 pr-4 text-left font-normal">
                <span className="flex items-center gap-2 font-medium">
                  {algoSpec(r.name).label}
                  {r.name === best && <BestBadge />}
                </span>
                <span className="font-mono text-[11px] text-muted">{paramText(r.params)}</span>
              </th>
              {columns.map((c, i) => {
                const v = c.value(r)
                const top = v !== null && v === bests[i]
                return (
                  <td key={c.key} className={`px-3 py-3 text-right font-mono tabular-nums ${top ? 'font-semibold text-ink' : 'text-slate-600'}`}>
                    {fmt(v, c.digits ?? 3)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
