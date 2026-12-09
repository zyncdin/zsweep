'use client'

import { Button } from '@zyncdin/ui'
import { ArrowUpRight, CheckCircle2, Plus, RefreshCw, Trophy } from 'lucide-react'
import type { Address } from 'viem'
import { openExternalUrl } from '@/lib/farcaster'
import { shortenAddress } from '@/lib/format'
import type { SweepReceiptSummary, SweepStatsResponse } from '@/lib/types'
import { AssetCoin, FarcasterArchGlyph } from './BrandGlyphs'
import { useCountUp } from './CountUp'
import { TokenStack } from './TokenAvatar'
import { ZLimitPromo } from './ZLimitPromo'

export interface SweepResultProps {
  address: Address
  username: string | null
  pfpUrl: string | null
  summary: SweepReceiptSummary
  stats: SweepStatsResponse | null
  isMiniApp: boolean
  isAddedMiniApp: boolean
  canShareCast: boolean
  onCast: () => void
  onAddMiniApp: () => void
  onDone: () => void
}

export function SweepResult({
  address,
  username,
  summary,
  stats,
  isMiniApp,
  isAddedMiniApp,
  canShareCast,
  onCast,
  onAddMiniApp,
  onDone,
}: SweepResultProps) {
  const decimals = summary.asset === 'ETH' ? 4 : 2
  const animatedOut = useCountUp(summary.amountRaw, 800)
  const displayOut =
    summary.amountRaw > 0 && summary.amountRaw < 0.0001
      ? summary.amountLabel
      : summary.amountRaw > 0
        ? animatedOut.toFixed(decimals)
        : summary.amountLabel
  const refundedCount = Math.max(0, summary.skippedCount - summary.failedRefundCount)

  const showTopPct = stats?.topPct !== null && stats?.topPct !== undefined && stats.topPct <= 50
  const durationDisplay = `${Math.max(0.5, summary.durationSec).toFixed(1)}s`
  const zLimitContext = summary.asset === 'ETH' ? 'success_eth' : 'success_usdc'
  const accountLabel = username ? `@${username}` : shortenAddress(address, 4)

  return (
    <div className="space-y-5">
      <section aria-labelledby="receipt-heading" className="vault-panel rounded-2xl">
        {/* Verified settlement header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3.5 sm:px-6 sm:py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success-soft text-success-soft-foreground">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="receipt-heading"
                className="text-[16px] font-semibold tracking-[-0.015em] text-card-foreground"
              >
                Settlement receipt
              </h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Confirmed on Base · Sent directly to your wallet
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-soft px-2.5 py-1 text-[12px] font-medium text-success-soft-foreground">
            <span>Settled</span>
            {stats && stats.todayCount > 0 && (
              <span className="num">· #{stats.todayCount.toLocaleString('en-US')}</span>
            )}
          </span>
        </div>

        <div className="space-y-3.5 p-4 sm:space-y-5 sm:p-6">
          {/* Authoritative settled output well */}
          <div className="vault-well rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] text-muted-foreground sm:text-[12.5px]">
                  Net amount received
                </p>
                <p className="num price-settle mt-1 text-[30px] leading-none font-semibold tracking-[-0.03em] text-success sm:mt-1.5 sm:text-[40px]">
                  +{displayOut} {summary.asset}
                </p>
              </div>
              <AssetCoin asset={summary.asset} size={36} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-[13px] text-muted-foreground">
              <div className="flex items-center gap-2.5">
                <TokenStack items={summary.tokenIcons} maxVisible={4} size={24} />
                <span>
                  {summary.usdValue > 0 ? `${summary.usdLabel} consolidated from ` : 'From '}
                  {summary.count} {summary.count === 1 ? 'token' : 'tokens'}
                </span>
              </div>

              {showTopPct && (
                <span className="inline-flex items-center gap-1 rounded-md border border-warning/35 bg-warning-soft px-2 py-0.5 text-[12px] font-medium text-warning-soft-foreground">
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  <span>Top {stats.topPct}% today</span>
                </span>
              )}
            </div>
          </div>

          {/* Hairline settlement details */}
          <dl className="space-y-2.5 rounded-xl border border-border bg-background/45 px-4 py-3.5 text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Account</dt>
              <dd className="num text-foreground">{accountLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Settlement time</dt>
              <dd className="num text-foreground">{durationDisplay}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tokens consolidated</dt>
              <dd className="num text-foreground">
                {summary.count} succeeded
                {refundedCount > 0 ? ` · ${refundedCount} refunded` : ''}
                {summary.failedRefundCount > 0
                  ? ` · ${summary.failedRefundCount} refund failed`
                  : ''}
              </dd>
            </div>
            {summary.txHash && (
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2.5">
                <dt className="text-muted-foreground">Transaction</dt>
                <dd>
                  <button
                    type="button"
                    onClick={() =>
                      void openExternalUrl(`https://basescan.org/tx/${summary.txHash}`, isMiniApp)
                    }
                    className="num inline-flex cursor-pointer items-center gap-1 font-medium text-primary-soft-foreground underline-offset-4 hover:underline"
                  >
                    <span>
                      {summary.txHash.slice(0, 10)}…{summary.txHash.slice(-6)}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </dd>
              </div>
            )}
          </dl>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {canShareCast ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onPress={onCast}
                  className="flex-1 font-semibold"
                >
                  <FarcasterArchGlyph size={15} />
                  <span>Share receipt on Farcaster</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onPress={onDone}
                  className="border border-border-strong"
                >
                  <RefreshCw aria-hidden="true" />
                  <span>Scan again</span>
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onPress={onDone}
                className="font-semibold"
              >
                <RefreshCw aria-hidden="true" />
                <span>Scan wallet again</span>
              </Button>
            )}

            {isMiniApp && !isAddedMiniApp && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onPress={onAddMiniApp}
                className="w-full text-muted-foreground hover:text-foreground"
              >
                <Plus aria-hidden="true" />
                <span>Add zSweep to Farcaster</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      <ZLimitPromo variant="slim" context={zLimitContext} isMiniApp={isMiniApp} />
    </div>
  )
}
