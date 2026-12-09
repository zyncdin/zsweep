'use client'

import { Button, Skeleton } from '@zyncdin/ui'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { Address } from 'viem'
import { DUST_SWEEPER_ADDRESS, FEE_BPS, IS_SWEEPER_DEPLOYED, MAX_BATCH_TOKENS } from '@/lib/config'
import { formatUsd, formatWeiAmount, shortenAddress } from '@/lib/format'
import type { BatchQuoteResponse, OutputAsset, TokenBalance } from '@/lib/types'
import { AssetCoin } from './BrandGlyphs'
import { TokenStack } from './TokenAvatar'

export interface DustSummaryProps {
  address: Address
  isPreview: boolean
  isConnected: boolean
  isConnecting: boolean
  isWrongChain: boolean
  isSwitching: boolean
  canUseEvmWallet: boolean
  outputAsset: OutputAsset
  slippageBps: number
  onChangeOutputAsset: (asset: OutputAsset) => void
  selectedTokens: TokenBalance[]
  skippedCount: number
  batchQuote: BatchQuoteResponse | null
  isQuoting: boolean
  executableCount: number
  unverifiedPriceCount?: number
  errorMessage: string | null
  onOpenEdit: () => void
  onOpenSettings: () => void
  onExitPreview: () => void
  onConnectWallet: () => void
  onSwitchChain: () => void
  onSweep: () => void
  onRetryScan?: () => void
}

export function DustSummary({
  address,
  isPreview,
  isConnected,
  isConnecting,
  isWrongChain,
  isSwitching,
  canUseEvmWallet,
  outputAsset,
  slippageBps,
  onChangeOutputAsset,
  selectedTokens,
  skippedCount,
  batchQuote,
  isQuoting,
  executableCount,
  unverifiedPriceCount = 0,
  errorMessage,
  onOpenEdit,
  onOpenSettings,
  onExitPreview,
  onConnectWallet,
  onSwitchChain,
  onSweep,
  onRetryScan,
}: DustSummaryProps) {
  const quoteFingerprint = `${outputAsset}:${slippageBps}:${selectedTokens.map((t) => t.address.toLowerCase()).join(',')}:${batchQuote?.quotedAt ?? ''}:${batchQuote?.netOut ?? ''}:${batchQuote?.minTotalOut ?? ''}`
  const [reviewedFingerprint, setReviewedFingerprint] = useState<string | null>(null)
  const isReviewing = reviewedFingerprint === quoteFingerprint

  const rawHeroUsd =
    batchQuote && batchQuote.grossOutUsd > 0
      ? batchQuote.grossOutUsd
      : selectedTokens.reduce((sum, token) => sum + (token.usdValue ?? 0), 0)

  const decimals = outputAsset === 'ETH' ? 4 : 2
  const feePctLabel = `${((batchQuote?.feeBps ?? FEE_BPS) / 100).toFixed(2)}%`
  const slippageLabel = `${(slippageBps / 100).toFixed(slippageBps % 100 === 0 ? 0 : 1)}%`

  const netOutDisplay =
    batchQuote && batchQuote.quotableCount > 0
      ? formatWeiAmount(batchQuote.netOut, batchQuote.tokenOutDecimals, decimals)
      : null

  const minOutDisplay =
    batchQuote && batchQuote.quotableCount > 0
      ? formatWeiAmount(batchQuote.minTotalOut, batchQuote.tokenOutDecimals, decimals)
      : null

  const feeOutDisplay =
    batchQuote && batchQuote.quotableCount > 0
      ? formatWeiAmount(batchQuote.feeAmount, batchQuote.tokenOutDecimals, decimals)
      : null

  const hasPositiveFee = (() => {
    if (!batchQuote || batchQuote.quotableCount === 0) return false
    try {
      return BigInt(batchQuote.feeAmount) > 0n
    } catch {
      return false
    }
  })()

  const netUsdDisplay =
    batchQuote && batchQuote.netOutUsd > 0 ? formatUsd(batchQuote.netOutUsd) : '—'

  const canSweep =
    IS_SWEEPER_DEPLOYED &&
    !isQuoting &&
    executableCount > 0 &&
    isConnected &&
    !isPreview &&
    !isWrongChain &&
    canUseEvmWallet

  const ctaUsdLabel = rawHeroUsd >= 0.01 ? formatUsd(rawHeroUsd) : `${executableCount} tokens`

  const symbolPreview = (() => {
    const syms = selectedTokens.slice(0, 3).map((t) => t.symbol)
    if (syms.length === 0) return 'Choose tokens to consolidate'
    const extra = selectedTokens.length - syms.length
    return extra > 0 ? `${syms.join(', ')} +${extra}` : syms.join(', ')
  })()

  return (
    <section
      aria-label="Dust sweep composer"
      className="vault-panel min-w-0 overflow-hidden rounded-2xl"
    >
      {/* Output asset switcher & authoritative sweep valuation */}
      <div className="flex items-center justify-between gap-2.5 border-b border-border px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-5">
        <fieldset
          aria-label="Receive asset"
          className="inline-flex shrink-0 rounded-xl border border-border bg-background/80 p-0.5 sm:p-1"
        >
          {(['ETH', 'USDC'] as const).map((asset) => {
            const active = outputAsset === asset
            return (
              <button
                key={asset}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeOutputAsset(asset)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-2 sm:px-3.5 sm:text-[13px] ${
                  active
                    ? 'bg-card text-foreground shadow-raised ring-1 ring-border-strong'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <AssetCoin asset={asset} size={16} />
                <span>{asset}</span>
              </button>
            )
          })}
        </fieldset>

        <div className="min-w-0 text-right">
          <div className="flex items-center justify-end gap-1.5 text-[11.5px] text-muted-foreground sm:text-[12px]">
            <span
              className="live-dot"
              data-state={batchQuote && !isQuoting ? 'live' : 'idle'}
              aria-hidden="true"
            />
            <span className="truncate">
              {isQuoting ? 'Quoting…' : batchQuote ? 'Live quote' : 'Estimated'}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-end gap-1.5 sm:mt-1.5 sm:gap-2">
            {isQuoting && rawHeroUsd === 0 ? (
              <Skeleton shape="text" className="h-7! w-24! rounded-lg sm:h-8! sm:w-32!" />
            ) : (
              <p
                key={`${outputAsset}:${batchQuote?.netOut ?? 'est'}`}
                className="num price-settle text-[24px] leading-none font-semibold tracking-[-0.025em] text-foreground sm:text-[32px]"
              >
                {formatUsd(rawHeroUsd)}
              </p>
            )}
            <span className="hidden text-[12.5px] text-muted-foreground sm:inline">
              in {selectedTokens.length} {selectedTokens.length === 1 ? 'token' : 'tokens'}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-3 p-4 sm:space-y-5 sm:p-6">
        {/* Single compact preview strip */}
        {isPreview ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary-soft/35 px-3 py-2 text-[12px] text-foreground sm:px-3.5 sm:py-2.5 sm:text-[13px]">
            <span className="min-w-0 truncate">
              Previewing <span className="num font-medium">{shortenAddress(address, 4)}</span>
            </span>
            <button
              type="button"
              onClick={isConnected ? onExitPreview : onConnectWallet}
              className="shrink-0 cursor-pointer font-medium text-primary-soft-foreground underline-offset-4 hover:underline"
            >
              {isConnected ? 'My wallet' : 'Connect'}
            </button>
          </div>
        ) : !IS_SWEEPER_DEPLOYED ? (
          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] leading-snug text-warning-soft-foreground sm:px-3.5 sm:py-2.5 sm:text-[13px]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="min-w-0">
              <span className="font-semibold">Preview mode:</span> Live quotes active; contract not
              deployed yet.
            </span>
          </div>
        ) : null}

        {/* Selected tokens selector well */}
        <div className="vault-well rounded-xl">
          <button
            type="button"
            onClick={onOpenEdit}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-foreground/[0.02] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:gap-3.5 sm:p-4"
          >
            <TokenStack
              items={selectedTokens.map((t) => ({
                id: t.address,
                symbol: t.symbol,
                iconUrl: t.iconUrl,
              }))}
              maxVisible={4}
              size={26}
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[13.5px] font-semibold text-foreground sm:text-[14px]">
                  {selectedTokens.length} {selectedTokens.length === 1 ? 'token' : 'tokens'}
                </span>
                <span className="num text-[11px] text-muted-foreground sm:text-[11.5px]">
                  / {MAX_BATCH_TOKENS} max
                </span>
              </div>
              <p className="mt-0.5 truncate text-[12px] text-muted-foreground sm:text-[12.5px]">
                {symbolPreview}
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border-strong bg-card px-2.5 py-1 text-[12px] font-medium text-foreground sm:py-1.5 sm:text-[12.5px]">
              <span>Edit</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            </span>
          </button>

          {skippedCount > 0 && (
            <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-[11.5px] text-muted-foreground sm:px-4 sm:py-2.5 sm:text-[12px]">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-success-soft-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {skippedCount} risky or illiquid {skippedCount === 1 ? 'token' : 'tokens'} skipped
                </span>
              </span>
              <button
                type="button"
                onClick={onOpenEdit}
                className="shrink-0 cursor-pointer font-medium text-muted-foreground hover:text-foreground"
              >
                Inspect
              </button>
            </div>
          )}
        </div>

        {/* Inline error alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2.5 rounded-xl border border-destructive/35 bg-destructive-soft px-3 py-2 text-[12.5px] text-destructive-soft-foreground sm:px-3.5 sm:py-2.5 sm:text-[13px]"
          >
            <span className="min-w-0 truncate">{errorMessage}</span>
            {onRetryScan && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onPress={onRetryScan}
                className="shrink-0 text-foreground"
              >
                <RefreshCw aria-hidden="true" />
                <span>Retry</span>
              </Button>
            )}
          </div>
        )}

        {/* Either Inline Review-Before-Sign Panel OR Transparent Economics + Primary CTA */}
        {isReviewing && canSweep && batchQuote ? (
          <div className="space-y-3.5 rounded-xl border border-primary/40 bg-primary-soft/35 p-3.5 sm:space-y-4 sm:p-4">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary-soft-foreground"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-[13.5px] font-semibold text-foreground sm:text-[14px]">
                    Verify batch before signing
                  </h3>
                  <p className="text-[12px] text-muted-foreground sm:text-[12.5px]">
                    Confirm these exact parameters match your wallet prompt.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewedFingerprint(null)}
                aria-label="Close review"
                className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="space-y-1.5 border-t border-border pt-2.5 text-[12px] sm:space-y-2 sm:pt-3 sm:text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Batch</dt>
                <dd className="num font-medium text-foreground">
                  {executableCount} {executableCount === 1 ? 'token' : 'tokens'} → {outputAsset}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Expected net output</dt>
                <dd className="num font-medium text-success">
                  {netOutDisplay} {outputAsset}{' '}
                  <span className="text-muted-foreground">({netUsdDisplay})</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">
                  {executableCount > 1 ? 'On-chain floor (all succeed)' : 'On-chain minimum'}
                </dt>
                <dd className="num text-foreground">
                  {minOutDisplay} {outputAsset}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Wallet calls</dt>
                <dd className="text-foreground">
                  {executableCount} exact {executableCount === 1 ? 'approval' : 'approvals'} + 1
                  sweep
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Contract</dt>
                <dd className="num text-foreground">
                  {shortenAddress(DUST_SWEEPER_ADDRESS, 4)} · Zero custody
                </dd>
              </div>
            </dl>

            {unverifiedPriceCount > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-warning/35 bg-warning-soft px-3 py-2 text-[12px] leading-relaxed text-warning-soft-foreground"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {unverifiedPriceCount}{' '}
                  {unverifiedPriceCount === 1 ? 'token lacks' : 'tokens lack'} an independent
                  DeFiLlama USD price feed. Verify expected output before signing.
                </span>
              </div>
            )}

            <div className="grid grid-cols-5 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onPress={() => setReviewedFingerprint(null)}
                className="col-span-2"
              >
                <ArrowLeft aria-hidden="true" />
                <span>Back</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onPress={onSweep}
                className="col-span-3 font-semibold"
              >
                <span>Confirm &amp; sign</span>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Transparent Sweep Economics */}
            <div className="rounded-xl border border-border bg-background/45 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground">Estimated receive (net)</p>
                  <p className="text-[11.5px] text-muted-foreground sm:text-[12px]">
                    After {feePctLabel} fee · {isQuoting ? 'updating…' : netUsdDisplay}
                  </p>
                </div>
                <div className="num shrink-0 whitespace-nowrap text-right text-[17px] font-semibold text-success sm:text-[18px]">
                  {isQuoting ? (
                    <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Quoting…</span>
                    </span>
                  ) : netOutDisplay ? (
                    `${netOutDisplay} ${outputAsset}`
                  ) : (
                    `0 ${outputAsset}`
                  )}
                </div>
              </div>

              <dl className="mt-2.5 space-y-1.5 border-t border-border pt-2.5 text-[12px] sm:mt-3.5 sm:space-y-2 sm:pt-3 sm:text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    {executableCount > 1 ? 'Minimum if all succeed' : 'Minimum guaranteed'}
                  </dt>
                  <dd className="num shrink-0 whitespace-nowrap text-foreground">
                    {isQuoting ? '—' : minOutDisplay ? `${minOutDisplay} ${outputAsset}` : '—'}
                  </dd>
                </div>
                <div className="hidden items-center justify-between gap-2 sm:flex">
                  <dt className="text-muted-foreground">
                    Protocol fee ({feePctLabel} on output only)
                  </dt>
                  <dd className="num shrink-0 whitespace-nowrap text-muted-foreground">
                    {isQuoting
                      ? '—'
                      : hasPositiveFee && feeOutDisplay
                        ? `−${feeOutDisplay} ${outputAsset}`
                        : `0 ${outputAsset}`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Max slippage</dt>
                  <dd className="flex items-center gap-2">
                    <span className="num text-foreground">{slippageLabel}</span>
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] font-medium text-primary-soft-foreground hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                      <span>Adjust</span>
                    </button>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">ERC-20 approvals</dt>
                  <dd className="font-medium text-success-soft-foreground">Exact amounts only</dd>
                </div>
              </dl>
            </div>

            {/* Primary 1-tap CTA */}
            <div>
              {!canUseEvmWallet ? (
                <Button type="button" variant="primary" size="lg" fullWidth isDisabled>
                  <span>EVM wallet unavailable</span>
                </Button>
              ) : !isConnected || isPreview ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isPending={isConnecting}
                  onPress={isConnected && isPreview ? onExitPreview : onConnectWallet}
                  className="font-semibold"
                >
                  <Wallet aria-hidden="true" />
                  <span>
                    {isConnected && isPreview
                      ? 'Switch to my wallet'
                      : isConnecting
                        ? 'Connecting wallet…'
                        : 'Connect wallet to sweep'}
                  </span>
                </Button>
              ) : isWrongChain ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isPending={isSwitching}
                  onPress={onSwitchChain}
                  className="font-semibold"
                >
                  <span>{isSwitching ? 'Switching to Base…' : 'Switch network to Base'}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isDisabled={!canSweep}
                  onPress={() => setReviewedFingerprint(quoteFingerprint)}
                  className="font-semibold"
                >
                  {isQuoting ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>Updating live routes…</span>
                    </>
                  ) : !IS_SWEEPER_DEPLOYED ? (
                    <span>Preview mode · Not deployed</span>
                  ) : executableCount === 0 ? (
                    <span>Select routable tokens</span>
                  ) : (
                    <span>Review sweep · {ctaUsdLabel}</span>
                  )}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
