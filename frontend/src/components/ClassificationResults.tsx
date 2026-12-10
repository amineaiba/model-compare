import { useState } from 'react'
import type { ClassifyResponse, ClassifyResult } from '../api'
import { algoSpec } from '../lib/algorithms'
import { useChartColors } from '../lib/theme'
import { Chart } from './Chart'
import { MetricTable, ResultsHero, type Column } from './common'
import { Card, SectionLabel, Segmented } from './ui'

const METRICS = [
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'precision', label: 'Precision' },
  { key: 'recall', label: 'Recall' },
  { key: 'f1', label: 'F1' },
] as const

const columns: Column<ClassifyResult>[] = [
  ...METRICS.map((m) => ({ key: m.key, label: m.label, value: (r: ClassifyResult) => r[m.key], better: 'high' as const })),
  { key: 'time', label: 'Time (ms)', value: (r) => r.train_ms, better: null, digits: 1 },
]

export function ClassificationResults({ data }: { data: ClassifyResponse }) {
  const [matrixFor, setMatrixFor] = useState(data.best)
  const colors = useChartColors()
  const shown = data.results.find((r) => r.name === matrixFor) ?? data.results[0]
  // Zoom the bars on the useful range, so small gaps between models are visible.
  const lowest = Math.min(...data.results.flatMap((r) => METRICS.map((m) => r[m.key])))
  const yMin = Math.max(0, Math.floor((lowest - 0.1) * 10) / 10)

  return (
    <div className="space-y-5">
      <ResultsHero
        context={`Classification · ranked by F1 · ${data.n_train} train / ${data.n_test} test rows`}
        metric="F1 score (macro)"
        best={data.best}
        rows={data.results.map((r) => ({ name: r.name, params: r.params, value: r.f1, detail: `accuracy ${(r.accuracy * 100).toFixed(1)}%` }))}
      >
        <MetricTable rows={data.results} columns={columns} best={data.best} />
      </ResultsHero>

      <SectionLabel>Charts</SectionLabel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Metrics by model">
          <Chart
            label="Grouped bar chart of accuracy, precision, recall and F1 for each model"
            data={data.results.map((r) => ({
              type: 'bar',
              name: algoSpec(r.name).short,
              x: METRICS.map((m) => m.label),
              y: METRICS.map((m) => r[m.key]),
              marker: { color: algoSpec(r.name).color },
              hovertemplate: '%{x}: %{y:.3f}<extra>%{fullData.name}</extra>',
            }))}
            layout={{ barmode: 'group', yaxis: { range: [yMin, 1.01], tickformat: '.0%' } }}
          />
        </Card>

        <Card
          title="Confusion matrix"
          action={
            <Segmented
              label="Model for the confusion matrix"
              value={shown.name}
              onChange={setMatrixFor}
              options={data.results.map((r) => ({ value: r.name, label: algoSpec(r.name).short }))}
            />
          }
        >
          <Chart
            label={`Confusion matrix for ${algoSpec(shown.name).label}`}
            data={[
              {
                type: 'heatmap',
                z: shown.confusion_matrix,
                x: data.labels,
                y: data.labels,
                colorscale: [[0, colors.heatLow], [1, colors.primary]],
                showscale: false,
                text: shown.confusion_matrix,
                texttemplate: '%{text}',
                hovertemplate: 'True %{y}<br>Predicted %{x}<br>%{z} rows<extra></extra>',
              },
            ]}
            layout={{
              xaxis: { title: { text: 'Predicted' }, type: 'category' },
              yaxis: { title: { text: 'True' }, autorange: 'reversed', type: 'category' },
              margin: { l: 90, r: 16, t: 8, b: 56 },
            }}
          />
        </Card>
      </div>
    </div>
  )
}
