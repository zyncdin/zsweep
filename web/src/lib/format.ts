import { formatUnits } from 'viem'

export function shortenAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 2) return address
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`
}

export function formatTokenAmount(human: string | number, maxDecimals = 4): string {
  const num = typeof human === 'string' ? Number(human) : human
  if (!Number.isFinite(num) || num === 0) return '0'
  if (num < 0.0001) return '<0.0001'
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 2 })}M`
  }
  if (num >= 1_000) {
    return num.toLocaleString('en-US', { maximumFractionDigits: 2 })
  }
  return num.toLocaleString('en-US', { maximumFractionDigits: maxDecimals })
}

export function formatWeiAmount(raw: string, decimals: number, maxDecimals = 5): string {
  try {
    const human = formatUnits(BigInt(raw), decimals)
    return formatTokenAmount(human, maxDecimals)
  } catch {
    return '0'
  }
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (value > 0 && value < 0.01) return '<$0.01'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}
