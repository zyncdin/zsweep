'use client'

import { cn, SafeArea } from '@zyncdin/ui'
import { useEffect } from 'react'
import { MAX_BATCH_TOKENS } from '@/lib/config'
import { formatUsd } from '@/lib/format'
import type { DustThreshold, TokenBalance, TokenQuoteResult } from '@/lib/types'
import { SkippedTokenRow, TokenRow } from './TokenRow'

const THRESHOLD_CHIPS: Array<{ label: string; value: DustThreshold }> = [
  { label: '<$5', value: 5 },
  { label: '<$10', value: 10 },
  { label: 'All', value: null },
]

export interface TokenSheetProps {
  open: boolean
  threshold: DustThreshold
  onChangeThreshold: (next: DustThreshold) => void
  selectableTokens: TokenBalance[]
  skippedEntries: Array<{ token: TokenBalance; quote: TokenQuoteResult }>
  selectedSet: Set<string>
  selectedCount: number
  selectedUsdTotal: number
  onToggleToken: (address: string) => void
  onClose: () => void
}

export function TokenSheet({
  open,
  threshold,
  onChangeThreshold,
  selectableTokens,
  skippedEntries,
  selectedSet,
  selectedCount,
  selectedUsdTotal,
  onToggleToken,
  onClose,
}: TokenSheetProps) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const maxReached = selectedCount >= MAX_BATCH_TOKENS

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-[430px] flex-col justify-end">
      <button
        type="button"
        aria-label="Close token picker"
        onClick={onClose}
        className="zs-sheet-scrim absolute inset-0 cursor-default bg-[#030408]/65 backdrop-blur-[3px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select tokens"
        className="zs-sheet-up relative z-10 flex max-h-[86dvh] flex-col rounded-t-[30px] border-t border-white/[0.13] bg-[#0e1118] px-[18px] pt-2.5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-[5px] w-10 shrink-0 rounded-full bg-white/[0.13]"
        />

        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 className="zs-display text-[21px] font-bold tracking-[-0.02em] text-[#eef1f7]">
            Tokens
          </h2>
          <div className="flex gap-1 rounded-xl bg-[#10131b] p-[3px]">
            {THRESHOLD_CHIPS.map((chip) => {
              const active = threshold === chip.value
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onChangeThreshold(chip.value)}
                  className={cn(
                    'h-[30px] cursor-pointer rounded-[9px] px-2.5 text-[12.5px] font-semibold transition',
                    active
                      ? 'bg-[#171b26] text-[#eef1f7] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.13)]'
                      : 'text-[#8b93a7] hover:text-[#eef1f7]',
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-2 flex-1 overflow-y-auto overscroll-contain pr-0.5">
          <div className="mt-3 mb-0.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#5d6477]">
            <span>Sweep · {selectedCount}</span>
            <span className="font-mono">
              {selectedCount}/{MAX_BATCH_TOKENS}
            </span>
          </div>

          {selectableTokens.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#8b93a7]">
              No tokens under this filter.
            </p>
          ) : (
            selectableTokens.map((token) => {
              const isSelected = selectedSet.has(token.address.toLowerCase())
              return (
                <TokenRow
                  key={token.address}
                  token={token}
                  selected={isSelected}
                  disabled={!isSelected && maxReached}
                  onToggle={onToggleToken}
                />
              )
            })
          )}

          {skippedEntries.length > 0 && (
            <>
              <div className="mt-4 mb-0.5 text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#5d6477]">
                Skipped · {skippedEntries.length}
              </div>
              {skippedEntries.map(({ token, quote }) => (
                <SkippedTokenRow key={token.address} token={token} quote={quote} />
              ))}
            </>
          )}
        </div>

        <SafeArea edges={['bottom']} className="shrink-0">
          <div className="pt-3.5 pb-6">
            <button
              type="button"
              onClick={onClose}
              className="h-[52px] w-full cursor-pointer rounded-2xl bg-[#eef1f7] text-[15px] font-bold text-[#05060a] transition active:scale-[0.985]"
            >
              Done{selectedUsdTotal >= 0.01 ? ` · ${formatUsd(selectedUsdTotal)}` : ''}
            </button>
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
