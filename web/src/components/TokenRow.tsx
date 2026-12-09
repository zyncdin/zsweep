'use client'

import { cn } from '@zyncdin/ui'
import { Check } from 'lucide-react'
import { formatUsd } from '@/lib/format'
import type { TokenBalance, TokenQuoteResult } from '@/lib/types'
import { TokenAvatar } from './TokenAvatar'

interface TokenRowProps {
  token: TokenBalance
  selected: boolean
  disabled: boolean
  onToggle: (address: string) => void
}

export function TokenRow({ token, selected, disabled, onToggle }: TokenRowProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onToggle(token.address)}
      className={cn(
        'flex w-full items-center gap-3 border-b border-border px-1 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary',
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer hover:bg-foreground/[0.025]',
      )}
    >
      <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={32} dimmed={!selected} />

      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'truncate text-[14px] font-semibold leading-tight',
            selected ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {token.symbol}
        </div>
        {token.name && token.name !== token.symbol && (
          <div className="mt-0.5 truncate text-[12px] text-muted-foreground">{token.name}</div>
        )}
      </div>

      {token.unpriced ? (
        <span className="shrink-0 rounded-md border border-warning/35 bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning-soft-foreground">
          Unpriced
        </span>
      ) : (
        <span
          className={cn(
            'num shrink-0 text-[13.5px] font-medium',
            selected ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {formatUsd(token.usdValue)}
        </span>
      )}

      <span
        aria-hidden="true"
        className={cn(
          'ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
          selected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border-strong bg-transparent text-transparent',
        )}
      >
        {selected && <Check className="h-3 w-3 stroke-[2.75]" />}
      </span>
    </button>
  )
}

export function formatSkipReason(quote: TokenQuoteResult): string {
  if (quote.status === 'high_impact') {
    if (quote.priceImpactPct !== null && quote.priceImpactPct >= 80)
      return 'Suspected scam / >80% impact'
    return 'High price impact'
  }
  const lower = (quote.reason ?? '').toLowerCase()
  if (lower.includes('liquidity')) return 'No liquidity'
  if (lower.includes('zero')) return 'Balance too small'
  return 'No swap route'
}

export function SkippedTokenRow({
  token,
  quote,
}: {
  token: TokenBalance
  quote: TokenQuoteResult
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 border-b border-border px-1 py-3 text-left opacity-75">
      <div className="flex min-w-0 items-center gap-3">
        <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={30} dimmed />
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-medium leading-tight text-muted-foreground">
            {token.symbol}
          </div>
          <div className="mt-0.5 truncate text-[12px] text-muted-foreground/80">
            {formatSkipReason(quote)}
          </div>
        </div>
      </div>
      <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        Skipped
      </span>
    </div>
  )
}
