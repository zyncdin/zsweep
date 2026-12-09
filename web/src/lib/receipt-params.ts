import type { OutputAsset } from './types'

export interface ParsedReceiptParams {
  username: string | null
  amountOut: string
  asset: OutputAsset
  usdLabel: string | null
  count: number
  topPct: number | null
  sweepNum: number | null
  symbols: string[]
}

function firstValue(v: string | string[] | undefined | null): string {
  if (Array.isArray(v)) return v[0]?.trim() ?? ''
  return typeof v === 'string' ? v.trim() : ''
}

function sanitizeUsername(raw: string): string | null {
  const cleaned = raw
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 24)
  return cleaned.length > 0 ? cleaned : null
}

function sanitizeAmount(raw: string): string | null {
  const cleaned = raw.replace(/[^0-9.,]/g, '').slice(0, 14)
  if (!cleaned || !/\d/.test(cleaned)) return null
  return cleaned
}

function sanitizeSymbols(raw: string): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((s) =>
      s
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 8),
    )
    .filter((s) => s.length > 0)
    .slice(0, 6)
}

export function parseReceiptParams(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): ParsedReceiptParams | null {
  const get = (key: string) =>
    input instanceof URLSearchParams ? (input.get(key)?.trim() ?? '') : firstValue(input[key])

  const amountOut = sanitizeAmount(get('out'))
  const rawAsset = get('a').toUpperCase()
  const asset: OutputAsset | null = rawAsset === 'ETH' || rawAsset === 'USDC' ? rawAsset : null
  const rawCount = Number.parseInt(get('n'), 10)

  if (!amountOut || !asset || !Number.isFinite(rawCount) || rawCount <= 0 || rawCount > 100) {
    return null
  }

  const rawUsd = sanitizeAmount(get('usd'))
  const rawTop = Number.parseInt(get('top'), 10)
  const rawNum = Number.parseInt(get('num'), 10)

  return {
    username: sanitizeUsername(get('u')),
    amountOut,
    asset,
    usdLabel: rawUsd ? `$${rawUsd}` : null,
    count: rawCount,
    topPct: Number.isFinite(rawTop) && rawTop >= 1 && rawTop <= 50 ? rawTop : null,
    sweepNum: Number.isFinite(rawNum) && rawNum >= 1 && rawNum <= 99_999_999 ? rawNum : null,
    symbols: sanitizeSymbols(get('t')),
  }
}

export function buildReceiptQuery(params: {
  username?: string | null
  amountOut: string
  asset: OutputAsset
  usdValue?: number | null
  count: number
  topPct?: number | null
  sweepNum?: number | null
  symbols?: string[]
}): string {
  const qs = new URLSearchParams()
  qs.set('out', params.amountOut)
  qs.set('a', params.asset)
  qs.set('n', String(params.count))
  if (params.username) {
    const clean = sanitizeUsername(params.username)
    if (clean) qs.set('u', clean)
  }
  if (
    typeof params.usdValue === 'number' &&
    Number.isFinite(params.usdValue) &&
    params.usdValue > 0
  ) {
    qs.set('usd', params.usdValue.toFixed(2))
  }
  if (typeof params.topPct === 'number' && params.topPct >= 1 && params.topPct <= 50) {
    qs.set('top', String(Math.round(params.topPct)))
  }
  if (typeof params.sweepNum === 'number' && params.sweepNum >= 1) {
    qs.set('num', String(Math.round(params.sweepNum)))
  }
  if (params.symbols && params.symbols.length > 0) {
    const cleanSymbols = params.symbols
      .map((s) =>
        s
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 8),
      )
      .filter(Boolean)
      .slice(0, 6)
    if (cleanSymbols.length > 0) qs.set('t', cleanSymbols.join(','))
  }
  return qs.toString()
}
