'use client'

import { Button, cn, SafeArea } from '@zyncdin/ui'
import { X } from 'lucide-react'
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
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close token selector"
        onClick={onClose}
        className="vault-sheet-scrim absolute inset-0 cursor-default bg-background/75 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="token-sheet-title"
        className="vault-sheet-up relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-2xl border border-border-strong bg-popover shadow-overlay sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2
              id="token-sheet-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-popover-foreground"
            >
              Select tokens
            </h2>
            <p className="num text-[12px] text-muted-foreground">
              {selectedCount} of {MAX_BATCH_TOKENS} max per batch
            </p>
          </div>

          <div className="flex items-center gap-2">
            <fieldset
              aria-label="Dust threshold"
              className="inline-flex gap-0.5 rounded-lg border border-border bg-background/80 p-0.5"
            >
              {THRESHOLD_CHIPS.map((chip) => {
                const active = threshold === chip.value
                return (
                  <button
                    key={chip.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeThreshold(chip.value)}
                    className={cn(
                      'num h-7 cursor-pointer rounded-md px-2 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                      active
                        ? 'bg-card text-foreground shadow-raised'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </fieldset>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              isIconOnly
              aria-label="Close"
              onPress={onClose}
              className="w-8 text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-2">
          {selectableTokens.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">
              No routable tokens match this filter.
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
            <div className="mt-4">
              <p className="pb-1.5 text-[12px] font-medium text-muted-foreground">
                Excluded automatically ({skippedEntries.length})
              </p>
              {skippedEntries.map(({ token, quote }) => (
                <SkippedTokenRow key={token.address} token={token} quote={quote} />
              ))}
            </div>
          )}
        </div>

        <SafeArea edges={['bottom']} className="shrink-0 border-t border-border">
          <div className="px-5 py-4">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onPress={onClose}
              className="font-semibold"
            >
              <span>Done{selectedUsdTotal >= 0.01 ? ` · ${formatUsd(selectedUsdTotal)}` : ''}</span>
            </Button>
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
