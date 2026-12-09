'use client'

import { cn } from '@zyncdin/ui'
import { type CSSProperties, useState } from 'react'

const ORB_PALETTE = [
  '#A36EFD',
  '#1FAE5B',
  '#2E7CF6',
  '#0EA5E9',
  '#F97316',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#84CC16',
  '#F43F5E',
  '#14B8A6',
  '#6366F1',
] as const

export function getTokenColor(symbol: string): string {
  const upper = symbol.toUpperCase()
  if (upper === 'DEGEN') return '#A36EFD'
  if (upper === 'HIGHER') return '#1FAE5B'
  if (upper === 'TOSHI') return '#2E7CF6'
  if (upper === 'BRETT') return '#0EA5E9'
  if (upper === 'AERO') return '#F97316'
  if (upper === 'USDC') return '#2775CA'
  if (upper === 'WETH' || upper === 'ETH') return '#6266EA'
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
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size, ...style }}
        className={cn(
          'shrink-0 rounded-full bg-[#10131b] object-cover ring-1 ring-white/10',
          dimmed && 'grayscale brightness-75',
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
        background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${color} 50%, white), ${color} 52%, color-mix(in oklab, ${color} 62%, black))`,
        boxShadow: 'inset 0 -2px 5px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(255, 255, 255, 0.08)',
        ...style,
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-mono font-semibold tracking-tight text-white/95',
        dimmed && 'grayscale brightness-75',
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
  ringColor = '#10131b',
}: {
  items: Array<{ id?: string; symbol: string; iconUrl?: string | null }>
  maxVisible?: number
  size?: number
  ringColor?: string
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
            marginLeft: idx === 0 ? 0 : -Math.round(size * 0.32),
            boxShadow: `0 0 0 2px ${ringColor}`,
          }}
          className="inline-flex rounded-full"
        >
          <TokenAvatar symbol={item.symbol} iconUrl={item.iconUrl} size={size} />
        </span>
      ))}
      {overflow > 0 && (
        <span
          style={{
            width: size,
            height: size,
            marginLeft: visible.length === 0 ? 0 : -Math.round(size * 0.32),
            boxShadow: `0 0 0 2px ${ringColor}`,
            fontSize: Math.max(9, Math.round(size * 0.36)),
          }}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#171b26] font-mono font-semibold text-[#8b93a7]"
        >
          +{overflow}
        </span>
      )}
    </span>
  )
}
