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
        'flex w-full items-center gap-3 border-b border-white/[0.07] px-0.5 py-2.5 text-left transition',
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer active:opacity-80',
      )}
    >
      <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={32} dimmed={!selected} />

      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'truncate text-[14.5px] font-semibold leading-tight',
            selected ? 'text-[#eef1f7]' : 'text-[#8b93a7]',
          )}
        >
          {token.symbol}
        </div>
      </div>

      <span
        className={cn(
          'shrink-0 font-mono text-[13.5px] font-semibold tabular-nums',
          selected ? 'text-[#eef1f7]' : 'text-[#8b93a7]',
        )}
      >
        {formatUsd(token.usdValue)}
      </span>

      <span
        aria-hidden="true"
        className={cn(
          'ml-1 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition',
          selected
            ? 'border-transparent text-[#05060a]'
            : 'border-white/[0.15] bg-transparent text-transparent',
        )}
        style={
          selected
            ? {
                background:
                  'linear-gradient(115deg, #67e8f9 0%, #3c7de6 38%, #6366f1 68%, #8b5cf6 100%)',
              }
            : undefined
        }
      >
        {selected && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
    </button>
  )
}

export function formatSkipReason(quote: TokenQuoteResult): string {
  if (quote.status === 'high_impact') {
    if (quote.priceImpactPct !== null && quote.priceImpactPct >= 80) return 'Scam'
    return 'High impact'
  }
  const lower = (quote.reason ?? '').toLowerCase()
  if (lower.includes('liquidity')) return 'No liquidity'
  if (lower.includes('zero')) return 'Too small'
  return 'No route'
}

export function SkippedTokenRow({
  token,
  quote,
}: {
  token: TokenBalance
  quote: TokenQuoteResult
}) {
  return (
    <div className="flex w-full items-center gap-3 border-b border-white/[0.07] px-0.5 py-2.5 text-left opacity-70">
      <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={32} dimmed />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px] font-semibold leading-tight text-[#8b93a7]">
          {token.symbol}
        </div>
        <div className="mt-0.5 truncate text-[11.5px] font-medium text-[#5d6477]">
          {formatSkipReason(quote)}
        </div>
      </div>
    </div>
  )
}
