'use client'

import { ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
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
    // Once a full post-sweep/clean promo was shown in this session, don't repeat it on a second sweep.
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

function LimitChart({ direction }: { direction: 'buy' | 'sell' }) {
  const gradId = useId().replace(/:/g, '')
  const path =
    direction === 'buy'
      ? 'M2 18 C14 14 20 30 32 26 S50 40 60 46 S76 60 84 58 S98 44 102 40'
      : 'M2 66 C14 70 20 54 32 58 S50 44 60 38 S76 24 84 26 S98 40 102 44'
  const y = direction === 'buy' ? 58 : 26

  return (
    <svg
      viewBox="0 0 104 84"
      preserveAspectRatio="none"
      className="h-[84px] w-[104px] shrink-0 self-stretch"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#38BDF8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#10E5A3" />
        </linearGradient>
      </defs>
      <line
        x1="0"
        x2="104"
        y1={y}
        y2={y}
        stroke="#10E5A3"
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.7"
      />
      <text
        x="2"
        y={direction === 'buy' ? y + 11 : y - 5}
        fill="#10E5A3"
        opacity="0.75"
        style={{ fontSize: '7.5px', fontWeight: 600, fontFamily: 'var(--font-mono)' }}
      >
        LIMIT
      </text>
      <path
        d={path}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        className="zs-chart-dash"
      />
      <circle
        cx="84"
        cy={y}
        r="4"
        fill="#10E5A3"
        style={{ filter: 'drop-shadow(0 0 5px #10E5A3)' }}
      />
    </svg>
  )
}

export interface ZLimitPromoProps {
  variant: 'slim' | 'card'
  context: ZLimitPromoContext
  isMiniApp: boolean
  delayed?: boolean
}

export function ZLimitPromo({ variant, context, isMiniApp, delayed = false }: ZLimitPromoProps) {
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

  if (variant === 'slim') {
    const headline =
      context === 'sweeping'
        ? 'Limit orders on Base'
        : context === 'success_eth'
          ? 'Sell ETH at your price'
          : 'Buy ETH at your price'

    return (
      <div
        className={`zs-zlimit-border w-full rounded-[20px] p-px text-left ${delayed ? 'zs-delayed-in' : ''}`}
      >
        <div className="zs-zlimit-bg flex items-center gap-2.5 rounded-[19px] px-3 py-2.5">
          <ZLimitLogo size={30} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="zs-display truncate text-[14px] font-bold leading-tight text-[#eef1f7]">
              {headline}
            </div>
            <div className="mt-0.5 truncate text-[11.5px] font-medium text-[#8b93a7]">
              zLimit · by zyncdin
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpen}
            className="zs-zlimit-btn inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[11px] px-3.5 text-[13px] font-bold text-[#03130d] transition active:scale-[0.97]"
          >
            Open
          </button>
          <button
            type="button"
            aria-label="Dismiss zLimit promo"
            onClick={handleDismiss}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#5d6477] transition hover:text-[#eef1f7]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="zs-zlimit-border w-full rounded-[20px] p-px text-left">
      <div className="zs-zlimit-bg relative flex items-center gap-3 overflow-hidden rounded-[19px] py-3.5 pr-3.5 pl-4">
        <div className="absolute top-2.5 right-3 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#5d6477]">
          <span>by zyncdin</span>
          <button
            type="button"
            aria-label="Dismiss zLimit promo"
            onClick={handleDismiss}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#5d6477] transition hover:text-[#eef1f7]"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#a7f3d0]">
            <ZLimitLogo size={18} />
            <span>zLimit</span>
          </div>
          <div className="zs-display mt-1.5 text-[17px] font-bold leading-[1.2] tracking-[-0.015em] text-[#eef1f7]">
            Limit orders that fill themselves.
          </div>
          <div className="mt-1 text-[12px] font-medium text-[#8b93a7]">
            Uniswap v4 · 0% cancel fee
          </div>
          <button
            type="button"
            onClick={handleOpen}
            className="zs-zlimit-btn mt-2.5 inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-[11px] px-3.5 text-[13px] font-bold text-[#03130d] transition active:scale-[0.97]"
          >
            <span>Try zLimit</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <LimitChart direction="buy" />
      </div>
    </div>
  )
}
