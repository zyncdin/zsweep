'use client'

import { Checkbox, cn } from '@zyncdin/ui'
import { useState } from 'react'
import { formatTokenAmount, formatUsd, formatWeiAmount } from '@/lib/format'
import type { OutputAsset, TokenBalance, TokenQuoteResult } from '@/lib/types'

interface TokenRowProps {
  token: TokenBalance
  selected: boolean
  disabled: boolean
  outputAsset: OutputAsset
  outputDecimals: number
  quote?: TokenQuoteResult
  isQuoting: boolean
  onToggle: (address: string) => void
}

export function TokenRow({
  token,
  selected,
  disabled,
  outputAsset,
  outputDecimals,
  quote,
  isQuoting,
  onToggle,
}: TokenRowProps) {
  const [imgFailed, setImgFailed] = useState(false)

  const isTargetSame =
    (outputAsset === 'USDC' && token.symbol.toUpperCase() === 'USDC') ||
    quote?.reason === 'Already in target asset'

  const statusLine = (() => {
    if (isQuoting && selected) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary-soft-foreground">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
          Routing…
        </span>
      )
    }

    if (!quote) {
      if (token.unpriced) {
        return (
          <span
            title="No price feed available; KyberSwap checks live liquidity on selection"
            className="text-[11px] text-muted-foreground"
          >
            Unpriced
          </span>
        )
      }
      return null
    }

    if (quote.status === 'ok') {
      return (
        <span className="font-mono text-[12px] font-medium text-success tabular-nums">
          +{formatWeiAmount(quote.amountOut, outputDecimals, outputAsset === 'ETH' ? 5 : 2)}{' '}
          {outputAsset}
        </span>
      )
    }

    if (quote.status === 'high_impact') {
      return (
        <span
          title={quote.reason ?? 'High price impact'}
          className="text-[11px] font-semibold text-destructive"
        >
          {quote.priceImpactPct !== null
            ? `${quote.priceImpactPct.toFixed(0)}% impact`
            : 'High impact'}
        </span>
      )
    }

    return (
      <span
        title={quote.reason ?? 'No executable route'}
        className="text-[11px] text-muted-foreground"
      >
        {isTargetSame ? 'Target asset' : 'No route'}
      </span>
    )
  })()

  const monogram = token.symbol.slice(0, 2).toUpperCase()

  return (
    <Checkbox
      isSelected={selected}
      isDisabled={disabled}
      onChange={() => onToggle(token.address)}
      aria-label={`Select ${token.symbol}`}
      className={cn(
        'flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-all',
        selected
          ? 'border-primary/65 bg-surface-3 shadow-raised'
          : 'border-border bg-card hover:border-border-strong hover:bg-secondary',
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer active:scale-[0.99]',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {token.iconUrl && !imgFailed ? (
            // biome-ignore lint/performance/noImgElement: dynamic external ERC-20 token logo URL
            <img
              src={token.iconUrl}
              alt={token.symbol}
              width={36}
              height={36}
              onError={() => setImgFailed(true)}
              className="h-9 w-9 shrink-0 rounded-full bg-background object-cover ring-1 ring-border"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft font-mono text-[11px] font-semibold text-primary-soft-foreground ring-1 ring-border">
              {monogram}
            </div>
          )}

          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold leading-tight text-foreground">
              {token.symbol}
            </div>
            <div className="mt-0.5 truncate font-mono text-[12px] text-muted-foreground tabular-nums">
              {formatTokenAmount(token.balanceHuman, 4)}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end">
          <span className="font-mono text-[15px] font-semibold leading-tight text-foreground tabular-nums">
            {formatUsd(token.usdValue)}
          </span>
          {statusLine && <div className="mt-0.5">{statusLine}</div>}
        </div>
      </div>
    </Checkbox>
  )
}
