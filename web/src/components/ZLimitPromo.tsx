'use client'

import { Button } from '@zyncdin/ui'
import { ArrowUpRight, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ZLIMIT_URL } from '@/lib/config'
import { openZLimitMiniApp, triggerHaptic, type ZLimitPromoContext } from '@/lib/farcaster'
import { ZLimitLogo } from './BrandGlyphs'

const DISMISS_KEY = 'zsweep:zlimit:dismissedUntil'
const SESSION_SEEN_KEY = 'zsweep:zlimit:seenSlot'
const DISMISS_DAYS_MS = 7 * 24 * 60 * 60 * 1000

function isDismissedOrCapped(context: ZLimitPromoContext): boolean {
  if (typeof window === 'undefined') return false
  try {
    const rawUntil = window.localStorage.getItem(DISMISS_KEY)
    if (rawUntil && Number(rawUntil) > Date.now()) {
      return true
    }
    const seen = window.sessionStorage.getItem(SESSION_SEEN_KEY)
    if (seen && seen !== context && seen !== 'sweeping') {
      return true
    }
  } catch {
    // Ignore storage access errors in strict webviews.
  }
  return false
}

function recordDismiss(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS_MS))
  } catch {
    // Ignore storage access errors.
  }
}

function recordSessionImpression(context: ZLimitPromoContext): void {
  try {
    const existing = window.sessionStorage.getItem(SESSION_SEEN_KEY)
    if (!existing || existing === 'sweeping') {
      window.sessionStorage.setItem(SESSION_SEEN_KEY, context)
    }
  } catch {
    // Ignore storage access errors.
  }
}

export interface ZLimitPromoProps {
  variant: 'slim' | 'card'
  context: ZLimitPromoContext
  isMiniApp: boolean
  delayed?: boolean
}

export function ZLimitPromo({ variant, context, isMiniApp }: ZLimitPromoProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!ZLIMIT_URL) return
    if (isDismissedOrCapped(context)) return
    setVisible(true)
    recordSessionImpression(context)
  }, [context])

  if (!ZLIMIT_URL || !visible) return null

  function handleOpen() {
    triggerHaptic('light')
    void openZLimitMiniApp(context, isMiniApp)
  }

  function handleDismiss() {
    triggerHaptic('selection')
    recordDismiss()
    setVisible(false)
  }

  const headline =
    context === 'sweeping'
      ? 'Autonomous Uniswap v4 limit orders'
      : context === 'success_eth'
        ? 'Set a take-profit sell for your ETH'
        : context === 'success_usdc'
          ? 'Set a limit buy with your USDC'
          : 'Limit orders that execute themselves'

  if (variant === 'slim') {
    return (
      <div className="vault-panel flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <ZLimitLogo size={32} className="shrink-0 rounded-[8px]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-card-foreground">{headline}</p>
          <p className="truncate text-[12px] text-muted-foreground">
            zLimit by zyncdin · 0% cancel fee on Base
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onPress={handleOpen}
          className="shrink-0 border border-border-strong"
        >
          <span>Open</span>
          <ArrowUpRight aria-hidden="true" />
        </Button>
        <button
          type="button"
          aria-label="Dismiss zLimit recommendation"
          onClick={handleDismiss}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    )
  }

  return (
    <aside aria-label="zLimit sister protocol" className="vault-panel rounded-2xl p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ZLimitLogo size={30} className="shrink-0 rounded-[8px]" />
          <div>
            <p className="text-[13.5px] font-semibold text-card-foreground">zLimit</p>
            <p className="text-[12px] text-muted-foreground">by zyncdin · Uniswap v4</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss zLimit recommendation"
          onClick={handleDismiss}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3 text-[14px] font-medium text-foreground">{headline}.</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
        Put swept ETH or USDC to work with non-custodial, self-executing limit orders on Base. 0.15%
        fill fee, 0% cancel fee.
      </p>

      <div className="mt-4">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onPress={handleOpen}
          className="border border-border-strong"
        >
          <span>Open zLimit</span>
          <ArrowUpRight aria-hidden="true" />
        </Button>
      </div>
    </aside>
  )
}
