import type { ReactNode } from 'react'
import type { Params } from '../api'
import { algoSpec } from '../lib/algorithms'
import { fmt, paramText } from '../lib/format'
import { BestBadge, Spinner } from './ui'

export interface RankRow {
  name: string
  params: Params
  value: number | null
  /** Short secondary text, like "Accuracy 91.1%". */
  detail?: string
}

const byScore = (a: RankRow, b: RankRow) => (b.value ?? -Infinity) - (a.value ?? -Infinity)

/**
 * The hero of the results: one card that ranks the models on the main metric,
 * then shows every metric in a table under it.
 */
export function ResultsHero({ context, metric, rows, best, children, footer }: {
  context: string
  metric: string
  rows: RankRow[]
  best: string | null
  children?: ReactNode
  footer?: ReactNode
}) {
  const winner = rows.find((r) => r.name === best)
  // A model that scores above the winner was excluded by the backend (for example, mostly noise).
  const excluded = new Set(rows.filter((r) => winner && r.value !== null && r.value > (winner.value ?? Infinity)).map((r) => r.name))
  const ranked = [...rows].sort((a, b) => Number(excluded.has(a.name)) - Number(excluded.has(b.name)) || byScore(a, b))
  return (
    <section aria-labelledby="results-title" className="min-w-0 animate-rise overflow-hidden rounded-[10px] border border-line bg-surface shadow-[0_1px_2px_rgba(22,24,29,0.04),0_8px_24px_-12px_rgba(22,24,29,0.12)]">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line px-5 pb-4 pt-5 sm:px-6">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{context}</p>
          <h2 id="results-title" className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-[28px]">
            {winner ? (
              <>
                {algoSpec(winner.name).label} <span className="font-normal text-muted">wins</span>
              </>
            ) : (
              'No model could be scored'
            )}
          </h2>
          {!winner && <p className="mt-1 text-sm text-muted">Try other parameters, for example a different DBSCAN radius.</p>}
        </div>
        {winner && (
          <div className="text-right">
            <p className="font-mono text-4xl font-medium leading-none tabular-nums text-best">{fmt(winner.value)}</p>
            <p className="mt-1.5 text-xs text-muted">{metric}</p>
          </div>
        )}
      </header>

      <Ranking rows={ranked} best={best} excluded={excluded} />

      {children && (
        <div className="border-t border-line bg-canvas/60 px-5 pb-4 pt-3 sm:px-6">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">All metrics</p>
          {children}
          {footer && <div className="mt-3 space-y-1 text-xs text-muted">{footer}</div>}
        </div>
      )}
    </section>
  )
}

/** Before the first run: the same frame, with the chosen models waiting. */
export function PendingHero({ names, metric, running }: { names: string[]; metric: string; running: boolean }) {
  return (
    <section aria-live="polite" className="min-w-0 overflow-hidden rounded-[10px] border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Results</p>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-ink-soft">
            {running ? (
              <>
                <Spinner /> Training and scoring {names.length} models…
              </>
            ) : names.length ? (
              <>
                Press <kbd className="rounded border border-line-strong bg-canvas px-1.5 py-0.5 font-sans text-xs font-semibold text-ink">Compare</kbd> to rank these models by {metric}.
              </>
            ) : (
              'Pick at least one algorithm on the left.'
            )}
          </p>
        </div>
      </header>
      <Ranking rows={names.map((name) => ({ name, params: {}, value: null }))} best={null} pending running={running} />
    </section>
  )
}

function Ranking({ rows, best, excluded, pending = false, running = false }: { rows: RankRow[]; best: string | null; excluded?: Set<string>; pending?: boolean; running?: boolean }) {
  return (
    <ol className="divide-y divide-line">
      {rows.map((r, i) => {
        const spec = algoSpec(r.name)
        const isBest = r.name === best
        const out = excluded?.has(r.name) ?? false
        // Scores used here (F1, silhouette) top out at 1. Negative silhouette shows an empty bar.
        const width = r.value === null ? 0 : Math.max(0, Math.min(1, r.value)) * 100
        return (
          <li
            key={r.name}
            className={`relative grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3.5 sm:grid-cols-[1.75rem_minmax(12rem,20rem)_minmax(0,1fr)_4.5rem] sm:px-6 ${isBest ? 'bg-best-soft/70' : ''}`}
          >
            {isBest && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-best" />}
            <span className="font-mono text-xs tabular-nums text-muted">{pending || out ? '–' : String(i + 1).padStart(2, '0')}</span>

            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: spec.color }} />
                {spec.label}
                {isBest && <BestBadge />}
              </p>
              {!pending && (
                <p className="mt-0.5 font-mono text-[11px] leading-relaxed text-muted">
                  {[Object.keys(r.params).length ? paramText(r.params) : '', r.detail, out ? 'not ranked: most points are noise' : ''].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className="col-span-2 col-start-2 h-2 overflow-hidden rounded-full bg-sunk sm:col-span-1 sm:col-start-3 sm:row-start-1">
              {pending ? (
                <div className={`h-full w-full rounded-full ${running ? 'animate-pulse bg-line-strong/60' : ''}`} />
              ) : (
                <div
                  className="h-full origin-left animate-grow rounded-full"
                  style={{ width: `${width}%`, background: out ? 'var(--color-line-strong)' : spec.color, animationDelay: `${i * 80}ms` }}
                />
              )}
            </div>

            <span className={`col-start-3 row-start-1 text-right font-mono text-base tabular-nums sm:col-start-4 ${isBest ? 'font-semibold text-best' : 'text-ink-soft'}`}>
              {pending ? '—' : r.value === null ? 'n/a' : fmt(r.value)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export interface Column<R> {
  key: string
  label: string
  value: (r: R) => number | null
  better: 'high' | 'low' | null
  digits?: number
}

/** Every metric for every model. The best value in each scored column is bold. */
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
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="px-1 py-2 pr-4 font-medium">Algorithm</th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="px-3 py-2 text-right font-medium">
                {c.label}
                {c.better && <span className="ml-1 text-line-strong" aria-label={c.better === 'high' ? 'higher is better' : 'lower is better'}>{c.better === 'high' ? '↑' : '↓'}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line last:border-0">
              <th scope="row" className="whitespace-nowrap px-1 py-2.5 pr-4 text-left font-medium">
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-sm" style={{ background: algoSpec(r.name).color }} />
                  {algoSpec(r.name).short}
                  {r.name === best && <span className="sr-only">(best)</span>}
                </span>
              </th>
              {columns.map((c, i) => {
                const v = c.value(r)
                const top = v !== null && v === bests[i]
                return (
                  <td key={c.key} className={`px-3 py-2.5 text-right font-mono tabular-nums ${top ? 'font-semibold text-ink' : 'text-muted'}`}>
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
