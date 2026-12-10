import { useState } from 'react'
import type { ClusterResponse, ClusterResult, DendrogramResponse, ElbowPoint } from '../api'
import { NOISE_COLOR, algoSpec, colorFor } from '../lib/algorithms'
import { CHART_COLORS, useChartColors } from '../lib/theme'
import { Chart } from './Chart'
import { MetricTable, ResultsHero, type Column } from './common'
import { Card, SectionLabel, Segmented, Spinner } from './ui'

const columns: Column<ClusterResult>[] = [
  { key: 'k', label: 'Clusters', value: (r) => r.n_clusters, better: null, digits: 0 },
  { key: 'noise', label: 'Noise', value: (r) => r.n_noise, better: null, digits: 0 },
  { key: 'sil', label: 'Silhouette', value: (r) => r.silhouette, better: 'high' },
  { key: 'db', label: 'Davies-Bouldin', value: (r) => r.davies_bouldin, better: 'low' },
  { key: 'ch', label: 'Calinski-Harabasz', value: (r) => r.calinski_harabasz, better: 'high', digits: 1 },
  { key: 'ari', label: 'ARI', value: (r) => r.ari, better: 'high' },
  { key: 'time', label: 'Time (ms)', value: (r) => r.train_ms, better: null, digits: 1 },
]

function scatterTraces(data: ClusterResponse, result: ClusterResult, is3d: boolean, theme: (typeof CHART_COLORS)['light' | 'dark']) {
  const groups = [...new Set(result.labels)].sort((a, b) => a - b)
  const traces: Record<string, unknown>[] = groups.map((g) => {
    const idx = result.labels.flatMap((l, i) => (l === g ? [i] : []))
    const pick = (i: number) => idx.map((j) => data.points[j][i])
    return {
      type: is3d ? 'scatter3d' : 'scattergl',
      mode: 'markers',
      name: g === -1 ? 'Noise' : `Cluster ${g}`,
      x: pick(0),
      y: pick(1),
      ...(is3d ? { z: pick(2) } : {}),
      marker: { size: is3d ? 3.5 : 7, color: g === -1 ? NOISE_COLOR : colorFor(g), opacity: 0.85, line: { width: 0 } },
      hovertemplate: `${g === -1 ? 'Noise' : `Cluster ${g}`}<extra></extra>`,
    }
  })
  if (result.centroids) {
    const c = result.centroids
    traces.push({
      type: is3d ? 'scatter3d' : 'scatter',
      mode: 'markers',
      name: result.name === 'kmedoids' ? 'Medoids' : 'Centroids',
      x: c.map((p) => p[0]),
      y: c.map((p) => p[1]),
      ...(is3d ? { z: c.map((p) => p[2]) } : {}),
      marker: { symbol: is3d ? 'diamond' : 'x', size: is3d ? 7 : 14, color: theme.mark, line: { width: 2, color: theme.markLine } },
      hovertemplate: `${result.name === 'kmedoids' ? 'Medoid' : 'Centroid'}<extra></extra>`,
    })
  }
  return traces
}

export function ClusteringResults({ data, elbow, dendrogram, dendrogramLinkage }: {
  data: ClusterResponse
  elbow: ElbowPoint[] | null
  dendrogram: DendrogramResponse | null
  dendrogramLinkage: string
}) {
  const [shownId, setShownId] = useState(data.best ?? data.results[0].name)
  const [view, setView] = useState<'2d' | '3d'>('2d')
  const colors = useChartColors()
  const shown = data.results.find((r) => r.name === shownId) ?? data.results[0]
  const has3d = data.points[0]?.length >= 3
  const hasAri = data.results.some((r) => r.ari !== null)
  const is3d = view === '3d' && has3d
  const variance = data.explained_variance.map((v) => `${(v * 100).toFixed(0)}%`)

  return (
    <div className="space-y-5">
      <ResultsHero
        context={`Clustering · ranked by silhouette · ${data.points.length} points`}
        metric="Silhouette score (−1 to 1)"
        best={data.best}
        rows={data.results.map((r) => ({
          name: r.name,
          params: r.params,
          value: r.silhouette,
          detail: [`${r.n_clusters} clusters`, r.n_noise ? `${r.n_noise} noise` : '', r.ari !== null ? `ARI ${r.ari.toFixed(2)}` : ''].filter(Boolean).join(' · '),
        }))}
        footer={
          <>
            {data.results.some((r) => r.n_noise > 0) && <p>DBSCAN scores are computed without the noise points. A model that marks more than half of the points as noise cannot win.</p>}
            {hasAri && (
              <p>
                ARI compares the clusters with the column you left out (the true classes): 1 is a perfect match, 0 is random. The winner is chosen by silhouette, because real data has no true classes.
              </p>
            )}
          </>
        }
      >
        <MetricTable rows={data.results} columns={hasAri ? columns : columns.filter((c) => c.key !== 'ari')} best={data.best} />
      </ResultsHero>

      <SectionLabel>Charts</SectionLabel>

      <Card
        title="Clusters"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Algorithm to show" value={shown.name} onChange={setShownId} options={data.results.map((r) => ({ value: r.name, label: algoSpec(r.name).short }))} />
            {has3d && <Segmented label="Chart view" value={view} onChange={setView} options={[{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }]} />}
          </div>
        }
      >
        <p className="mb-2 text-xs text-muted">
          Points are projected with PCA. The axes keep {variance.join(' + ')} of the variance.
        </p>
        <Chart
          label={`Scatter plot of the clusters found by ${algoSpec(shown.name).label}`}
          height={440}
          data={scatterTraces(data, shown, is3d, colors)}
          layout={
            is3d
              ? {
                  margin: { l: 0, r: 0, t: 0, b: 0 },
                  scene: {
                    xaxis: { title: { text: 'PC1' }, gridcolor: colors.grid, zerolinecolor: colors.axis },
                    yaxis: { title: { text: 'PC2' }, gridcolor: colors.grid, zerolinecolor: colors.axis },
                    zaxis: { title: { text: 'PC3' }, gridcolor: colors.grid, zerolinecolor: colors.axis },
                  },
                  uirevision: 'keep',
                }
              : { xaxis: { title: { text: 'PC1' } }, yaxis: { title: { text: 'PC2' } }, uirevision: 'keep' }
          }
        />
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Elbow curve (K-Means)">
          {elbow ? (
            <Chart
              label="Elbow curve: inertia and silhouette for k from 1 to 10"
              data={[
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'Inertia',
                  x: elbow.map((p) => p.k),
                  y: elbow.map((p) => p.inertia),
                  line: { color: colors.primary, width: 2 },
                  hovertemplate: 'k=%{x}<br>Inertia %{y:.1f}<extra></extra>',
                },
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'Silhouette',
                  x: elbow.filter((p) => p.silhouette !== null).map((p) => p.k),
                  y: elbow.filter((p) => p.silhouette !== null).map((p) => p.silhouette),
                  yaxis: 'y2',
                  line: { color: colors.best, width: 2, dash: 'dot' },
                  hovertemplate: 'k=%{x}<br>Silhouette %{y:.3f}<extra></extra>',
                },
              ]}
              layout={{
                xaxis: { title: { text: 'k (number of clusters)' }, dtick: 1 },
                yaxis: { title: { text: 'Inertia' } },
                yaxis2: { title: { text: 'Silhouette' }, overlaying: 'y', side: 'right', showgrid: false, tickformat: '.2f' },
                margin: { l: 64, r: 64, t: 16, b: 48 },
              }}
            />
          ) : (
            <Loading />
          )}
        </Card>

        <Card title={`Dendrogram (AGNES, ${dendrogramLinkage})`}>
          {dendrogram ? (
            <Chart
              label="Dendrogram of the last 30 merges"
              data={dendrogram.icoord.map((xs, i) => ({
                type: 'scatter',
                mode: 'lines',
                x: xs,
                y: dendrogram.dcoord[i],
                line: { color: colors.primary, width: 1.5 },
                hoverinfo: 'skip',
                showlegend: false,
              }))}
              layout={{
                xaxis: {
                  tickvals: dendrogram.leaves.map((_, i) => 5 + i * 10),
                  ticktext: dendrogram.leaves,
                  tickangle: -60,
                  tickfont: { size: 9 },
                  showgrid: false,
                },
                yaxis: { title: { text: 'Distance' } },
                margin: { l: 56, r: 16, t: 16, b: 64 },
              }}
            />
          ) : (
            <Loading />
          )}
        </Card>
      </div>

      <Card title={`Cluster sizes (${algoSpec(shown.name).short})`}>
        <Chart
          label={`Histogram of cluster sizes for ${algoSpec(shown.name).label}`}
          height={260}
          data={[
            {
              type: 'bar',
              x: Object.keys(shown.sizes).map((k) => (k === '-1' ? 'Noise' : `Cluster ${k}`)),
              y: Object.values(shown.sizes),
              marker: { color: Object.keys(shown.sizes).map((k) => (k === '-1' ? NOISE_COLOR : colorFor(Number(k)))) },
              text: Object.values(shown.sizes),
              textposition: 'outside',
              cliponaxis: false,
              hovertemplate: '%{x}: %{y} points<extra></extra>',
            },
          ]}
          layout={{ yaxis: { title: { text: 'Points' } }, xaxis: { type: 'category' } }}
        />
      </Card>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex h-[340px] items-center justify-center gap-2 text-sm text-muted">
      <Spinner /> Computing…
    </div>
  )
}
