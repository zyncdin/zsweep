'use client'

import { Skeleton } from '@zyncdin/ui'
import { Loader2, ShieldCheck } from 'lucide-react'
import type { Address } from 'viem'
import { shortenAddress } from '@/lib/format'

const SCAN_STEPS = [
  'Reading Base ERC-20 token balances',
  'Filtering illiquid and high-impact tokens',
  'Fetching live KyberSwap routes and output floors',
] as const

export function ScanScreen({
  phase,
  address,
}: {
  phase: 'connecting' | 'scanning'
  address?: Address | null
}) {
  return (
    <section
      role="status"
      aria-busy="true"
      aria-label={phase === 'connecting' ? 'Connecting wallet' : 'Scanning Base balances'}
      className="vault-panel rounded-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 py-3.5 sm:px-6 sm:py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary-soft text-primary-soft-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-card-foreground">
              {phase === 'connecting' ? 'Connecting wallet…' : 'Scanning Base balances…'}
            </h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {address ? (
                <>
                  Inspecting{' '}
                  <span className="num text-foreground">{shortenAddress(address, 4)}</span> · No
                  signature required.
                </>
              ) : (
                'Read-only discovery · No signature required.'
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-1 text-[12px] text-muted-foreground">
          <span className="live-dot" aria-hidden="true" />
          <span>Base Mainnet</span>
        </span>
      </div>

      <div className="space-y-3.5 p-4 sm:space-y-5 sm:p-6">
        {/* Realistic value placeholder */}
        <div className="vault-well rounded-xl p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton shape="text" className="h-3.5! w-28! rounded-md" />
              <Skeleton shape="text" className="h-9! w-40! rounded-lg" />
            </div>
            <Skeleton shape="text" className="h-9! w-28! rounded-lg" />
          </div>
        </div>

        {/* Quiet checklist of what is running */}
        <ul className="divide-y divide-border rounded-xl border border-border bg-background/40">
          {SCAN_STEPS.map((label, idx) => (
            <li key={label} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[13px] text-muted-foreground">{label}</span>
              <Skeleton
                shape="text"
                className={idx === 0 ? 'h-4! w-16! rounded-md' : 'h-4! w-12! rounded-md'}
              />
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <span>Nothing leaves your wallet during scanning or route quoting.</span>
        </div>
      </div>
    </section>
  )
}
