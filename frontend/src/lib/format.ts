import type { Params } from '../api'

export const fmt = (v: number | null | undefined, digits = 3) =>
  v === null || v === undefined ? '—' : v.toFixed(digits)

export function paramText(params: Params) {
  const parts = Object.entries(params).map(([k, v]) => `${k}=${v}`)
  return parts.length ? parts.join(', ') : 'default'
}
