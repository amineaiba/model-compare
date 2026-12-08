import { useMemo, useState } from 'react'
import type { Dataset } from '../api'
import { NOISE_COLOR, colorFor } from '../lib/algorithms'
import { Chart } from './Chart'
import { Card, Select } from './ui'

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Dataset summary, first rows, and a histogram of one feature split by group. */
export function DataPreview({ dataset, groups, groupName }: {
  dataset: Dataset
  /** One group label per row (class or cluster). */
  groups: (string | number | null)[] | null
  groupName: string
}) {
  const numericCols = useMemo(
    () => dataset.columns.filter((c, i) => c !== dataset.target && dataset.rows.some((r) => isNumber(r[i]))),
    [dataset],
  )
  const [feature, setFeature] = useState(numericCols[0] ?? '')
  const col = dataset.columns.indexOf(numericCols.includes(feature) ? feature : numericCols[0])
  const missing = dataset.rows.reduce((n, r) => n + r.filter((v) => v === null).length, 0)
  const targetIdx = dataset.target ? dataset.columns.indexOf(dataset.target) : -1
  const classes = targetIdx >= 0 ? new Set(dataset.rows.map((r) => r[targetIdx])).size : null

  const traces = useMemo(() => {
    if (col < 0) return []
    const keys = groups ? [...new Set(groups)].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })) : [null]
    return keys.map((key, i) => ({
      type: 'histogram',
      name: key === null ? 'All rows' : key === -1 ? 'Noise' : String(key),
      x: dataset.rows.filter((_, r) => !groups || groups[r] === key).map((r) => r[col]).filter(isNumber),
      marker: { color: key === -1 ? NOISE_COLOR : colorFor(typeof key === 'number' ? key : i) },
      opacity: groups ? 0.7 : 1,
      hovertemplate: '%{x}: %{y} rows<extra>%{fullData.name}</extra>',
    }))
  }, [dataset, groups, col])

  const stats = [
    { label: 'Rows', value: dataset.rows.length },
    { label: 'Features', value: dataset.columns.length - (dataset.target ? 1 : 0) },
    { label: classes !== null ? 'Classes' : 'Target', value: classes ?? '—' },
    { label: 'Missing values', value: missing },
  ]

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-surface px-4 py-3">
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className="mt-1 font-mono text-2xl tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title={`Preview: ${dataset.name}`} className="xl:col-span-3">
          <div className="-m-5 max-h-[340px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface">
                <tr className="border-b border-line text-left text-xs text-muted">
                  {dataset.columns.map((c) => (
                    <th key={c} scope="col" className={`whitespace-nowrap px-4 py-2 font-medium ${c === dataset.target ? 'text-primary' : ''}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataset.rows.slice(0, 12).map((r, i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    {r.map((v, j) => (
                      <td key={j} className="whitespace-nowrap px-4 py-1.5 font-mono text-xs tabular-nums text-slate-600">
                        {v === null ? <span className="text-slate-300">null</span> : isNumber(v) ? +v.toFixed(3) : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Histogram"
          className="xl:col-span-2"
          action={
            numericCols.length > 0 && (
              <div className="w-40">
                <Select id="hist-feature" value={dataset.columns[col]} options={numericCols.map((c) => ({ value: c, label: c }))} onChange={setFeature} />
              </div>
            )
          }
        >
          <Chart
            label={`Histogram of ${dataset.columns[col]}`}
            height={300}
            data={traces}
            layout={{ barmode: 'overlay', xaxis: { title: { text: dataset.columns[col] } }, yaxis: { title: { text: 'Rows' } }, showlegend: !!groups, legend: { title: { text: `${groupName}: ` }, orientation: 'h', x: 0, y: 1.02, yanchor: 'bottom' } }}
          />
        </Card>
      </div>
    </div>
  )
}
