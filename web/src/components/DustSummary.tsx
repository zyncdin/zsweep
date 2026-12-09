'use client'

import { cn, SafeArea } from '@zyncdin/ui'
import { ChevronRight, Loader2, Shield } from 'lucide-react'
import type { Address } from 'viem'
import { FEE_BPS, IS_SWEEPER_DEPLOYED, MAX_BATCH_TOKENS } from '@/lib/config'
import { formatUsd, formatWeiAmount } from '@/lib/format'
import type { BatchQuoteResponse, OutputAsset, TokenBalance } from '@/lib/types'
import { AssetCoin, SparkleGlyph } from './BrandGlyphs'
import { useCountUp } from './CountUp'
import { TokenAvatar, TokenStack } from './TokenAvatar'
import { UserBar } from './UserBar'

const CLOUD_SLOTS = [
  { left: '4%', top: '14%', size: 30, delay: '0s' },
  { left: '84%', top: '8%', size: 24, delay: '-1.5s' },
  { left: '90%', top: '64%', size: 22, delay: '-3s' },
  { left: '2%', top: '70%', size: 20, delay: '-2s' },
] as const

export interface DustSummaryProps {
  address: Address
  username: string | null
  pfpUrl: string | null
  isPreview: boolean
  isConnected: boolean
  isConnecting: boolean
  isWrongChain: boolean
  isSwitching: boolean
  canUseEvmWallet: boolean
  outputAsset: OutputAsset
  onChangeOutputAsset: (asset: OutputAsset) => void
  selectedTokens: TokenBalance[]
  skippedCount: number
  batchQuote: BatchQuoteResponse | null
  isQuoting: boolean
  executableCount: number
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
  username,
  pfpUrl,
  isPreview,
  isConnected,
  isConnecting,
  isWrongChain,
  isSwitching,
  canUseEvmWallet,
  outputAsset,
  onChangeOutputAsset,
  selectedTokens,
  skippedCount,
  batchQuote,
  isQuoting,
  executableCount,
  errorMessage,
  onOpenEdit,
  onOpenSettings,
  onExitPreview,
  onConnectWallet,
  onSwitchChain,
  onSweep,
  onRetryScan,
}: DustSummaryProps) {
  const rawHeroUsd =
    batchQuote && batchQuote.grossOutUsd > 0
      ? batchQuote.grossOutUsd
      : selectedTokens.reduce((sum, token) => sum + (token.usdValue ?? 0), 0)

  const animatedUsd = useCountUp(rawHeroUsd, 900)
  const [dollars, cents] = animatedUsd.toFixed(2).split('.')

  const feePctLabel = `${((batchQuote?.feeBps ?? FEE_BPS) / 100).toFixed(1)}% fee`

  const netOutDisplay =
    batchQuote && batchQuote.quotableCount > 0
      ? formatWeiAmount(
          batchQuote.netOut,
          batchQuote.tokenOutDecimals,
          outputAsset === 'ETH' ? 4 : 2,
        )
      : null

  const netUsdDisplay =
    batchQuote && batchQuote.netOutUsd > 0 ? formatUsd(batchQuote.netOutUsd) : '—'

  const cloudTokens = selectedTokens.slice(0, 4)

  const canSweep =
    IS_SWEEPER_DEPLOYED &&
    !isQuoting &&
    executableCount > 0 &&
    isConnected &&
    !isPreview &&
    !isWrongChain &&
    canUseEvmWallet

  const ctaUsdLabel = rawHeroUsd >= 0.01 ? formatUsd(rawHeroUsd) : `${executableCount} tokens`

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <SafeArea edges={['top', 'start', 'end']} className="flex-1">
        <div className="px-5 pt-4 pb-32">
          <UserBar
            address={address}
            username={username}
            pfpUrl={pfpUrl}
            isPreview={isPreview}
            onExitPreview={onExitPreview}
            onOpenSettings={onOpenSettings}
          />

          {/* Hero Dollar Counter + Floating Token Cloud */}
          <div className="relative pt-10 pb-7 text-center">
            {cloudTokens.length > 0 && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                {cloudTokens.map((token, idx) => {
                  const slot = CLOUD_SLOTS[idx]
                  if (!slot) return null
                  return (
                    <span
                      key={token.address}
                      style={{
                        left: slot.left,
                        top: slot.top,
                        animationDelay: slot.delay,
                      }}
                      className="zs-float absolute opacity-90"
                    >
                      <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={slot.size} />
                    </span>
                  )
                })}
              </div>
            )}

            <div className="zs-display relative text-[74px] font-extrabold leading-none tracking-[-0.045em] text-[#eef1f7] tabular-nums">
              <span className="relative -top-[26px] mr-0.5 text-[40px] font-bold text-[#8b93a7]">
                $
              </span>
              <span>{dollars}</span>
              <span className="text-[#7a8296]">.{cents}</span>
            </div>

            <p className="relative mt-3 text-[14.5px] font-medium text-[#8b93a7]">
              {selectedTokens.length === 0
                ? 'No tokens selected'
                : `in ${selectedTokens.length} ${selectedTokens.length === 1 ? 'token' : 'tokens'}`}
            </p>
          </div>

          {/* ETH / USDC Switch */}
          <fieldset
            aria-label="Receive asset"
            className="grid grid-cols-2 gap-1 rounded-[17px] border border-white/[0.07] bg-[#10131b] p-1"
          >
            {(['ETH', 'USDC'] as const).map((asset) => {
              const active = outputAsset === asset
              return (
                <button
                  key={asset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeOutputAsset(asset)}
                  className={cn(
                    'flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[13px] text-[15px] font-semibold transition',
                    active
                      ? 'bg-[#171b26] text-[#eef1f7] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.13)]'
                      : 'bg-transparent text-[#8b93a7] hover:text-[#eef1f7]',
                  )}
                >
                  <AssetCoin asset={asset} size={20} />
                  <span>{asset}</span>
                </button>
              )
            })}
          </fieldset>

          {/* Quiet Quote Lines */}
          <div className="flex items-baseline justify-between px-1 pt-[18px] pb-1">
            <span className="text-[14px] text-[#8b93a7]">You get</span>
            <span className="font-mono text-[16px] font-semibold text-[#eef1f7] tabular-nums">
              {isQuoting ? (
                <span className="inline-flex items-center gap-1.5 text-[#8b93a7]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#67e8f9]" aria-hidden="true" />
                  Quoting…
                </span>
              ) : netOutDisplay ? (
                `${netOutDisplay} ${outputAsset}`
              ) : (
                `0 ${outputAsset}`
              )}
            </span>
          </div>

          <div className="flex items-center justify-between px-1 text-[12px] text-[#5d6477]">
            <span>{feePctLabel}</span>
            <span className="font-mono tabular-nums">{isQuoting ? '—' : netUsdDisplay}</span>
          </div>

          {/* Compact Tokens Pill → Opens Edit Sheet */}
          <button
            type="button"
            onClick={onOpenEdit}
            className="mt-[18px] flex w-full cursor-pointer items-center gap-3 rounded-[18px] border border-white/[0.07] bg-[#10131b] px-3.5 py-3 text-left transition hover:border-white/[0.13] active:scale-[0.99]"
          >
            <TokenStack
              items={selectedTokens.map((t) => ({ symbol: t.symbol, iconUrl: t.iconUrl }))}
              maxVisible={4}
              size={28}
              ringColor="#10131b"
            />

            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-[#eef1f7]">
                {selectedTokens.length} {selectedTokens.length === 1 ? 'token' : 'tokens'}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[12px] text-[#8b93a7]">
                {skippedCount > 0 ? (
                  <>
                    <Shield className="h-3 w-3 shrink-0 text-[#5ef0a8]" aria-hidden="true" />
                    <span className="truncate">{skippedCount} risky skipped</span>
                  </>
                ) : (
                  <span>Max {MAX_BATCH_TOKENS} per sweep</span>
                )}
              </div>
            </div>

            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-[#67e8f9]">
              <span>Edit</span>
              <ChevronRight className="h-[15px] w-[15px]" aria-hidden="true" />
            </span>
          </button>

          {/* Quiet Error Message */}
          {errorMessage && (
            <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl border border-[#f87171]/25 bg-[#f87171]/10 px-3.5 py-2.5 text-[12.5px] font-medium text-[#fca5a5]">
              <span>{errorMessage}</span>
              {onRetryScan && (
                <button
                  type="button"
                  onClick={onRetryScan}
                  className="shrink-0 cursor-pointer font-semibold text-[#eef1f7] underline-offset-2 hover:underline"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      </SafeArea>

      {/* Sticky Bottom 1-Tap CTA Dock */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]">
        <SafeArea edges={['bottom']} className="zs-dock-fade">
          <div className="px-5 pt-5 pb-6">
            {!canUseEvmWallet ? null : !isConnected || isPreview ? (
              <button
                type="button"
                disabled={isConnecting}
                onClick={isConnected && isPreview ? onExitPreview : onConnectWallet}
                className="zs-brand-cta relative flex h-[60px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[20px] text-[17px] font-bold text-[#05060a] transition active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SparkleGlyph size={16} />
                <span>
                  {isConnected && isPreview
                    ? 'Use my wallet'
                    : isConnecting
                      ? 'Connecting…'
                      : 'Connect wallet'}
                </span>
              </button>
            ) : isWrongChain ? (
              <button
                type="button"
                disabled={isSwitching}
                onClick={onSwitchChain}
                className="zs-brand-cta relative flex h-[60px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[20px] text-[17px] font-bold text-[#05060a] transition active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{isSwitching ? 'Switching…' : 'Switch to Base'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSweep}
                onClick={onSweep}
                className="zs-brand-cta relative flex h-[60px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[20px] text-[17px] font-bold text-[#05060a] transition active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isQuoting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Quoting…</span>
                  </>
                ) : !IS_SWEEPER_DEPLOYED ? (
                  <span>Preview mode</span>
                ) : executableCount === 0 ? (
                  <span>Select tokens</span>
                ) : (
                  <>
                    <SparkleGlyph size={16} />
                    <span>Sweep {ctaUsdLabel}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
