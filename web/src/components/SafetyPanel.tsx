'use client'

import { CopyButton } from '@zyncdin/ui'
import { ArrowUpRight, BadgeCheck, Ban, KeyRound, Route, ShieldCheck, Undo2 } from 'lucide-react'
import {
  DUST_SWEEPER_ADDRESS,
  FEE_BPS,
  IS_SWEEPER_DEPLOYED,
  KYBERSWAP_ROUTER_V2,
} from '@/lib/config'
import { openExternalUrl } from '@/lib/farcaster'

const MAX_FEE_BPS = 500

function buildGuarantees(feeBps: number) {
  return [
    {
      icon: KeyRound,
      title: 'Zero custody, holds $0 at rest',
      body: 'Output settles directly to your wallet inside the same transaction. The contract never retains user balances.',
    },
    {
      icon: Ban,
      title: 'Ownerless & immutable',
      body: 'No admin keys, no pause switch, and no upgrade proxy. Nobody can alter routing rules or freeze funds.',
    },
    {
      icon: Route,
      title: 'Single whitelisted DEX router',
      body: 'Locked to KyberSwap MetaAggregationRouterV2 at deployment. No arbitrary calls, and allowances reset to 0 after every swap.',
    },
    {
      icon: Undo2,
      title: 'Isolated swaps & auto-refund',
      body: 'Each token runs inside a gas-bounded sub-call with per-token minAmountOut. Honeypots or failing routes skip and refund automatically.',
    },
    {
      icon: BadgeCheck,
      title: `${(feeBps / 100).toFixed(2)}% fee, only on delivered output`,
      body: `Hard-capped at ${(MAX_FEE_BPS / 100).toFixed(2)}% in the contract. Never charged on skipped or refunded tokens.`,
    },
  ] as const
}

export function SafetyPanel({
  isMiniApp,
  embedded = false,
  feeBps = FEE_BPS,
}: {
  isMiniApp: boolean
  embedded?: boolean
  feeBps?: number
}) {
  const guarantees = buildGuarantees(feeBps)
  const sweeperExplorerUrl = IS_SWEEPER_DEPLOYED
    ? `https://basescan.org/address/${DUST_SWEEPER_ADDRESS}#code`
    : null
  const routerExplorerUrl = `https://basescan.org/address/${KYBERSWAP_ROUTER_V2}#code`

  return (
    <section
      aria-labelledby="safety-heading"
      className={embedded ? 'bg-popover' : 'vault-panel rounded-2xl'}
    >
      <div className="flex items-start gap-3 px-5 pt-5 pb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success-soft text-success-soft-foreground">
          <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id="safety-heading" className="text-[15px] font-semibold text-card-foreground">
            Safety by design
          </h2>
          <p className="text-[13px] text-muted-foreground">
            Enforced by the contract, not by promises.
          </p>
        </div>
      </div>

      <ul className="border-t border-border">
        {guarantees.map((item) => {
          const Icon = item.icon
          return (
            <li
              key={item.title}
              className="flex gap-3 border-b border-border px-5 py-3 last:border-b-0"
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-card-foreground">{item.title}</p>
                <p className="text-[12.5px] leading-relaxed text-muted-foreground text-pretty">
                  {item.body}
                </p>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="space-y-2.5 rounded-b-2xl border-t border-border bg-background/40 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] text-muted-foreground">DustSweeper contract</p>
            {IS_SWEEPER_DEPLOYED ? (
              <p className="num truncate text-[12.5px] text-card-foreground">
                {DUST_SWEEPER_ADDRESS.slice(0, 8)}…{DUST_SWEEPER_ADDRESS.slice(-6)}
              </p>
            ) : (
              <p className="text-[12.5px] text-warning">Preview mode · not deployed yet</p>
            )}
          </div>
          {IS_SWEEPER_DEPLOYED && sweeperExplorerUrl && (
            <div className="flex items-center gap-1">
              <CopyButton
                value={DUST_SWEEPER_ADDRESS}
                variant="ghost"
                size="sm"
                copyLabel="Copy DustSweeper contract address"
                copiedLabel="Copied"
              />
              <button
                type="button"
                onClick={() => void openExternalUrl(sweeperExplorerUrl, isMiniApp)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-medium text-primary-soft-foreground transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Verify on Basescan</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
          <div className="min-w-0">
            <p className="text-[12px] text-muted-foreground">Whitelisted router (KyberSwap v2)</p>
            <p className="num truncate text-[12.5px] text-card-foreground">
              {KYBERSWAP_ROUTER_V2.slice(0, 8)}…{KYBERSWAP_ROUTER_V2.slice(-6)}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <CopyButton
              value={KYBERSWAP_ROUTER_V2}
              variant="ghost"
              size="sm"
              copyLabel="Copy KyberSwap router address"
              copiedLabel="Copied"
            />
            <button
              type="button"
              onClick={() => void openExternalUrl(routerExplorerUrl, isMiniApp)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>Basescan</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
