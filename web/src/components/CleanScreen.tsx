'use client'

import { Button } from '@zyncdin/ui'
import { CheckCircle2, Layers, Plus, RefreshCw } from 'lucide-react'
import type { Address } from 'viem'
import { shortenAddress } from '@/lib/format'
import { FarcasterArchGlyph } from './BrandGlyphs'

export interface CleanScreenProps {
  address: Address
  username: string | null
  isPreview: boolean
  isMiniApp: boolean
  isAddedMiniApp: boolean
  canShareCast: boolean
  hiddenAboveFilterCount: number
  isScanning: boolean
  onShowAllTokens: () => void
  onRescan: () => void
  onAddMiniApp: () => void
  onCast: () => void
}

export function CleanScreen({
  address,
  username,
  isPreview,
  isMiniApp,
  isAddedMiniApp,
  canShareCast,
  hiddenAboveFilterCount,
  isScanning,
  onShowAllTokens,
  onRescan,
  onAddMiniApp,
  onCast,
}: CleanScreenProps) {
  const accountLabel = !isPreview && username ? `@${username}` : shortenAddress(address, 4)

  return (
    <section aria-labelledby="clean-heading" className="vault-panel rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3.5 sm:px-6 sm:py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success-soft text-success-soft-foreground">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="clean-heading"
              className="text-[18px] font-semibold tracking-[-0.02em] text-card-foreground"
            >
              Wallet is clean
            </h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {hiddenAboveFilterCount > 0
                ? 'No routable dust balances under $10 found on Base.'
                : 'No routable ERC-20 dust balances found on Base.'}
            </p>
          </div>
        </div>

        <span className="num rounded-lg border border-border bg-background/60 px-2.5 py-1 text-[12px] text-muted-foreground">
          {accountLabel}
        </span>
      </div>

      <div className="space-y-3.5 p-4 sm:space-y-5 sm:p-6">
        <div className="vault-well rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-medium text-foreground">
                {hiddenAboveFilterCount > 0
                  ? `${hiddenAboveFilterCount} larger ${hiddenAboveFilterCount === 1 ? 'token' : 'tokens'} hidden by the <$10 dust filter`
                  : 'All scanned balances are clear'}
              </p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {hiddenAboveFilterCount > 0
                  ? 'You can expand the filter to inspect and consolidate balances above $10.'
                  : 'Rescan anytime after receiving airdrops or leftover swap dust on Base.'}
              </p>
            </div>

            {hiddenAboveFilterCount > 0 && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onPress={onShowAllTokens}
                className="shrink-0 font-semibold"
              >
                <Layers aria-hidden="true" />
                <span>Show all {hiddenAboveFilterCount} tokens</span>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="md"
            isDisabled={isScanning}
            onPress={onRescan}
            className="border border-border-strong"
          >
            <RefreshCw className={isScanning ? 'animate-spin' : undefined} aria-hidden="true" />
            <span>{isScanning ? 'Scanning…' : 'Rescan wallet'}</span>
          </Button>

          {canShareCast && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onPress={onCast}
              className="border border-border-strong"
            >
              <FarcasterArchGlyph size={14} className="text-primary-soft-foreground" />
              <span>Share clean status</span>
            </Button>
          )}

          {isMiniApp && !isAddedMiniApp && (
            <Button
              type="button"
              variant="ghost"
              size="md"
              onPress={onAddMiniApp}
              className="text-muted-foreground hover:text-foreground"
            >
              <Plus aria-hidden="true" />
              <span>Add zSweep</span>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
