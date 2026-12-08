import Plotly from 'plotly.js-dist-min'
import createPlotlyComponent from 'react-plotly.js/factory'

const Plot = createPlotlyComponent(Plotly)

const baseLayout = {
  font: { family: 'Fira Sans, system-ui, sans-serif', size: 12, color: '#334155' },
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  margin: { l: 56, r: 16, t: 36, b: 48 },
  hoverlabel: { font: { family: 'Fira Code, monospace', size: 12 } },
  legend: { orientation: 'h' as const, x: 0, y: 1.02, yanchor: 'bottom' as const },
  xaxis: { gridcolor: '#f1f5f9', zerolinecolor: '#e2e8f0', linecolor: '#e2e8f0' },
  yaxis: { gridcolor: '#f1f5f9', zerolinecolor: '#e2e8f0', linecolor: '#e2e8f0' },
}

/** Plotly chart with the app's theme. `layout` is merged over the base. */
export function Chart({ data, layout = {}, height = 340, label }: {
  data: unknown[]
  layout?: Record<string, unknown>
  height?: number
  label: string
}) {
  const merged = {
    ...baseLayout,
    ...layout,
    xaxis: { ...baseLayout.xaxis, ...(layout.xaxis as object) },
    yaxis: { ...baseLayout.yaxis, ...(layout.yaxis as object) },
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
