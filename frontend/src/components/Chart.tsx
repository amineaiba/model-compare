import Plotly from 'plotly.js-dist-min'
import createPlotlyComponent from 'react-plotly.js/factory'
import { useChartColors } from '../lib/theme'

const Plot = createPlotlyComponent(Plotly)

const baseLayout = (c: ReturnType<typeof useChartColors>) => ({
  font: { family: 'IBM Plex Sans, system-ui, sans-serif', size: 12, color: c.font },
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  margin: { l: 56, r: 16, t: 36, b: 48 },
  hoverlabel: { font: { family: 'IBM Plex Mono, monospace', size: 12 } },
  legend: { orientation: 'h' as const, x: 0, y: 1.02, yanchor: 'bottom' as const },
  modebar: { bgcolor: 'rgba(0,0,0,0)', color: c.font, activecolor: c.primary },
  xaxis: { gridcolor: c.grid, zerolinecolor: c.axis, linecolor: c.axis },
  yaxis: { gridcolor: c.grid, zerolinecolor: c.axis, linecolor: c.axis },
})

/** Plotly chart with the app's theme. `layout` is merged over the base. */
export function Chart({ data, layout = {}, height = 340, label }: {
  data: unknown[]
  layout?: Record<string, unknown>
  height?: number
  label: string
}) {
  const base = baseLayout(useChartColors())
  const merged = {
    ...base,
    ...layout,
    xaxis: { ...base.xaxis, ...(layout.xaxis as object) },
    yaxis: { ...base.yaxis, ...(layout.yaxis as object) },
    height,
    autosize: true,
  }
  return (
    <div role="img" aria-label={label}>
      <Plot
        data={data}
        layout={merged}
        config={{ displaylogo: false, responsive: true, modeBarButtonsToRemove: ['lasso2d', 'select2d'] }}
        useResizeHandler
        style={{ width: '100%', height }}
      />
    </div>
  )
}
