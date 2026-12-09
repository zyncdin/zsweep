'use client'

import { cn } from '@zyncdin/ui'
import { type CSSProperties, useState } from 'react'

const ORB_PALETTE = [
  '#8B6CE8',
  '#2E9E6B',
  '#3A7BE0',
  '#2B95C9',
  '#D97B34',
  '#C85C8E',
  '#C9922E',
  '#279E80',
  '#6E9E35',
  '#D15568',
  '#2A9892',
  '#5F66D9',
] as const

export function getTokenColor(symbol: string): string {
  const upper = symbol.toUpperCase()
  if (upper === 'DEGEN') return '#8B6CE8'
  if (upper === 'HIGHER') return '#2E9E6B'
  if (upper === 'TOSHI') return '#3A7BE0'
  if (upper === 'BRETT') return '#2B95C9'
  if (upper === 'AERO') return '#D97B34'
  if (upper === 'USDC') return '#2775CA'
  if (upper === 'WETH' || upper === 'ETH') return '#5F66D9'
  let hash = 0
  for (let i = 0; i < upper.length; i++) {
    hash = (hash * 31 + upper.charCodeAt(i)) | 0
  }
  return ORB_PALETTE[Math.abs(hash) % ORB_PALETTE.length]
}

export interface TokenAvatarProps {
  symbol: string
  iconUrl?: string | null
  size?: number
  dimmed?: boolean
  className?: string
  style?: CSSProperties
}

export function TokenAvatar({
  symbol,
  iconUrl,
  size = 32,
  dimmed = false,
  className,
  style,
}: TokenAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false)
  const color = getTokenColor(symbol)
  const monogram =
    symbol
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 2)
      .toUpperCase() || '?'

  if (iconUrl && !imgFailed) {
    return (
      // biome-ignore lint/performance/noImgElement: dynamic external ERC-20 token logo URL
      <img
        src={iconUrl}
        alt={symbol}
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size, ...style }}
        className={cn(
          'shrink-0 rounded-full bg-surface-3 object-cover ring-1 ring-border-strong',
          dimmed && 'grayscale opacity-70',
          className,
        )}
      />
    )
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.34)),
        background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${color} 42%, white), ${color} 55%, color-mix(in oklab, ${color} 68%, black))`,
        boxShadow: 'inset 0 -1px 3px rgba(0, 0, 0, 0.25), 0 0 0 1px var(--border-strong)',
        ...style,
      }}
      className={cn(
        'num inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight text-white/95',
        dimmed && 'grayscale opacity-70',
        className,
      )}
    >
      {monogram}
    </span>
  )
}

export function TokenStack({
  items,
  maxVisible = 4,
  size = 28,
}: {
  items: Array<{ id?: string; symbol: string; iconUrl?: string | null }>
  maxVisible?: number
  size?: number
}) {
  const counts = new Map<string, number>()
  const visible = items.slice(0, maxVisible).map((item) => {
    const baseKey = item.id ?? item.symbol
    const seen = (counts.get(baseKey) ?? 0) + 1
    counts.set(baseKey, seen)
    return { ...item, stableKey: seen === 1 ? baseKey : `${baseKey}-${seen}` }
  })
  const overflow = Math.max(0, items.length - visible.length)

  return (
    <span className="inline-flex items-center">
      {visible.map((item, idx) => (
        <span
          key={item.stableKey}
          style={{
            marginLeft: idx === 0 ? 0 : -Math.round(size * 0.3),
          }}
          className="inline-flex rounded-full ring-2 ring-card"
        >
          <TokenAvatar symbol={item.symbol} iconUrl={item.iconUrl} size={size} />
        </span>
      ))}
      {overflow > 0 && (
        <span
          style={{
            width: size,
            height: size,
            marginLeft: visible.length === 0 ? 0 : -Math.round(size * 0.3),
            fontSize: Math.max(9, Math.round(size * 0.35)),
          }}
          className="num inline-flex shrink-0 items-center justify-center rounded-full bg-surface-3 font-semibold text-muted-foreground ring-2 ring-card"
        >
          +{overflow}
        </span>
      )}
    </span>
  )
}
