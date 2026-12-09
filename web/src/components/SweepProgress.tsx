'use client'

import { CheckCircle2, Clock, Loader2, ShieldCheck } from 'lucide-react'
import type { OutputAsset, TokenBalance } from '@/lib/types'
import { AssetCoin } from './BrandGlyphs'
import { TokenStack } from './TokenAvatar'
import { ZLimitPromo } from './ZLimitPromo'

export interface SweepProgressProps {
  tokens: TokenBalance[]
  outputAsset: OutputAsset
  awaitingSignature: boolean
  isMiniApp: boolean
}

export function SweepProgress({
  tokens,
  outputAsset,
  awaitingSignature,
  isMiniApp,
}: SweepProgressProps) {
  return (
    <div className="space-y-5">
      <section
        role="status"
        aria-busy="true"
        aria-label={awaitingSignature ? 'Waiting for wallet signature' : 'Confirming sweep on Base'}
        className="vault-panel rounded-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3.5 sm:px-6 sm:py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary-soft text-primary-soft-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-card-foreground">
                {awaitingSignature ? 'Confirm batch in your wallet' : 'Settling batch on Base…'}
              </h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {awaitingSignature
                  ? 'Review the exact-amount approvals and sweep call in your wallet prompt.'
                  : 'Waiting for Base block confirmation (~2 seconds).'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-1.5 text-[12.5px] font-medium text-foreground">
            <AssetCoin asset={outputAsset} size={18} />
            <span>Receiving {outputAsset}</span>
          </div>
        </div>

        <div className="space-y-3.5 p-4 sm:space-y-5 sm:p-6">
          <div className="vault-well flex items-center justify-between gap-3 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <TokenStack
                items={tokens.map((t) => ({
                  id: t.address,
                  symbol: t.symbol,
                  iconUrl: t.iconUrl,
                }))}
                maxVisible={5}
                size={28}
              />
              <div>
                <p className="text-[13.5px] font-semibold text-foreground">
                  Sweeping {tokens.length} {tokens.length === 1 ? 'token' : 'tokens'}
                </p>
                <p className="text-[12px] text-muted-foreground">
                  Consolidating into {outputAsset} via KyberSwap v2
                </p>
              </div>
            </div>
          </div>

          {/* 2-step execution timeline */}
          <ol className="divide-y divide-border rounded-xl border border-border bg-background/40 text-[13px]">
            <li className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2.5">
                {awaitingSignature ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                )}
                <span className="font-medium text-foreground">1. Wallet signature</span>
              </div>
              <span className="text-[12px] text-muted-foreground">
                {awaitingSignature ? 'Waiting…' : 'Signed'}
              </span>
            </li>

            <li className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2.5">
                {awaitingSignature ? (
                  <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                )}
                <span
                  className={
                    awaitingSignature ? 'text-muted-foreground' : 'font-medium text-foreground'
                  }
                >
                  2. On-chain settlement on Base
                </span>
              </div>
              <span className="text-[12px] text-muted-foreground">
                {awaitingSignature ? 'Pending' : 'Confirming…'}
              </span>
            </li>
          </ol>

          <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              Each swap runs isolated on-chain. Any failing token is refunded automatically.
            </span>
          </div>
        </div>
      </section>

      <ZLimitPromo variant="slim" context="sweeping" isMiniApp={isMiniApp} />
    </div>
  )
}
