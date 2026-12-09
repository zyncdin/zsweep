'use client'

import { Button } from '@zyncdin/ui'
import { ArrowRight, Search, ShieldCheck, Wallet } from 'lucide-react'
import { useState } from 'react'
import { isAddress } from 'viem'
import { DEMO_WALLET, FEE_BPS, MAX_BATCH_TOKENS } from '@/lib/config'
import { buildOpenInFarcasterUrl } from '@/lib/farcaster'
import { shortenAddress } from '@/lib/format'
import { AssetCoin, FarcasterArchGlyph } from './BrandGlyphs'

export interface BrowserLandingProps {
  canUseEvmWallet: boolean
  isConnecting: boolean
  connectError: string | null
  onConnectWallet: () => void
  onTryDemo: () => void
  onInspectAddress: (address: string) => void
}

export function BrowserLanding({
  canUseEvmWallet,
  isConnecting,
  connectError,
  onConnectWallet,
  onTryDemo,
  onInspectAddress,
}: BrowserLandingProps) {
  const [input, setInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)

  function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!isAddress(trimmed)) {
      setInputError('Enter a valid 0x Base address.')
      return
    }
    setInputError(null)
    onInspectAddress(trimmed)
  }

  return (
    <section aria-labelledby="landing-panel-heading" className="vault-panel rounded-2xl">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-5">
        <div className="min-w-0">
          <h2
            id="landing-panel-heading"
            className="text-[17px] font-semibold tracking-[-0.02em] text-card-foreground sm:text-[16px]"
          >
            <span className="lg:hidden">Consolidate Base dust.</span>
            <span className="hidden lg:inline">Start a wallet scan</span>
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground sm:text-[13px]">
            <span className="lg:hidden">
              Up to {MAX_BATCH_TOKENS} tokens → ETH or USDC · {(FEE_BPS / 100).toFixed(2)}% on
              output.
            </span>
            <span className="hidden lg:inline">
              Read-only discovery. No signature needed to scan or quote routes.
            </span>
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background/70 px-3 py-1.5 text-[12.5px] font-medium text-muted-foreground sm:flex">
          <AssetCoin asset="ETH" size={18} />
          <AssetCoin asset="USDC" size={18} />
          <span className="ml-1 text-foreground">ETH or USDC</span>
        </div>
      </div>

      <div className="space-y-3.5 p-4 sm:space-y-5 sm:p-6">
        {/* Primary wallet & Farcaster actions */}
        <div className="space-y-2">
          {canUseEvmWallet && (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              isPending={isConnecting}
              onPress={onConnectWallet}
              className="font-semibold"
            >
              <Wallet aria-hidden="true" />
              <span>{isConnecting ? 'Connecting wallet…' : 'Connect Base wallet'}</span>
            </Button>
          )}

          <a
            href={buildOpenInFarcasterUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[calc(var(--radius)*1.15)] border border-border-strong bg-card px-4 text-[13.5px] font-medium text-card-foreground shadow-raised transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-11 sm:text-[14px]"
          >
            <FarcasterArchGlyph size={14} className="text-primary-soft-foreground" />
            <span>Open in Farcaster</span>
          </a>
        </div>

        {connectError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/35 bg-destructive-soft px-3 py-2 text-[12.5px] text-destructive-soft-foreground"
          >
            {connectError}
          </div>
        )}

        {/* Read-only wallet inspection */}
        <div className="vault-well rounded-xl p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="inspect-address"
              className="text-[12.5px] font-medium text-foreground sm:text-[13px]"
            >
              Inspect any Base wallet
            </label>
            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-primary-soft-foreground transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[12.5px]"
            >
              <span>Inspect sample ({shortenAddress(DEMO_WALLET, 4)})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handlePasteSubmit} className="mt-2.5 space-y-1.5">
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="inspect-address"
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value)
                    if (inputError) setInputError(null)
                  }}
                  placeholder="Paste 0x Base address"
                  className="num h-9 w-full rounded-lg border border-border bg-background/85 pr-3 pl-8.5 text-[12.5px] text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/75 focus:border-primary/60 sm:h-10 sm:text-[13px]"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="h-9 shrink-0 sm:h-10">
                <span>Scan</span>
              </Button>
            </div>

            {inputError && (
              <p role="alert" className="text-[12px] text-warning">
                {inputError}
              </p>
            )}
          </form>
        </div>

        {/* Concise workflow overview (desktop only to keep mobile within 375x667) */}
        <dl className="hidden grid-cols-3 gap-3 border-t border-border pt-4 text-[12.5px] lg:grid">
          <div className="space-y-0.5">
            <dt className="font-medium text-foreground">1. Scan &amp; filter</dt>
            <dd className="leading-relaxed text-muted-foreground">
              Finds ERC-20 dust and automatically filters illiquid or scam tokens.
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-medium text-foreground">2. Verify exact quote</dt>
            <dd className="leading-relaxed text-muted-foreground">
              Review net output, slippage floor, and exact approvals before signing.
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-medium text-foreground">3. Single batch sweep</dt>
            <dd className="leading-relaxed text-muted-foreground">
              Consolidate up to {MAX_BATCH_TOKENS} tokens into ETH or USDC in one batch.
            </dd>
          </div>
        </dl>

        <div className="flex items-center gap-2 border-t border-border pt-3 text-[12px] text-muted-foreground sm:text-[12.5px]">
          <ShieldCheck
            className="h-3.5 w-3.5 shrink-0 text-success sm:h-4 sm:w-4"
            aria-hidden="true"
          />
          <span>Exact-amount approvals only · Read-only scan requires no signature.</span>
        </div>
      </div>
    </section>
  )
}
