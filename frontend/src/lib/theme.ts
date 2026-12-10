import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'model-compare-theme'
const listeners = new Set<() => void>()

function initial(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // storage can be blocked, fall back to the system setting
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

let current: Theme = initial()
document.documentElement.dataset.theme = current

export function setTheme(theme: Theme) {
  current = theme
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // not saved, still applied for this visit
  }
  listeners.forEach((l) => l())
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}

/** Plotly cannot read CSS variables, so charts get their colors from here. */
export const CHART_COLORS = {
  light: { font: '#3f4249', grid: '#efede8', axis: '#dedad2', heatLow: '#f6f5f1', mark: '#16181d', markLine: '#ffffff', primary: '#4338ca', best: '#b45309' },
  dark: { font: '#c5c3bc', grid: '#26272c', axis: '#3a3b40', heatLow: '#1b1c20', mark: '#ecebe6', markLine: '#121316', primary: '#8b93f8', best: '#f2a93b' },
} as const

export const useChartColors = () => CHART_COLORS[useTheme()]
