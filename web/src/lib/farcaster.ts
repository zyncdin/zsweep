'use client'

import { sdk } from '@farcaster/miniapp-sdk'
import { APP_URL, ZLIMIT_URL } from './config'
import { buildReceiptQuery } from './receipt-params'
import type { SweepReceiptSummary, SweepStatsResponse } from './types'

export type HapticKind = 'selection' | 'light' | 'success' | 'error'
export type ZLimitPromoContext = 'sweeping' | 'success_eth' | 'success_usdc' | 'clean'

export function triggerHaptic(kind: HapticKind): void {
  try {
    if (kind === 'selection' && typeof sdk?.haptics?.selectionChanged === 'function') {
      void sdk.haptics.selectionChanged().catch(() => undefined)
      return
    }
    if (kind === 'light' && typeof sdk?.haptics?.impactOccurred === 'function') {
      void sdk.haptics.impactOccurred('light').catch(() => undefined)
      return
    }
    if (
      (kind === 'success' || kind === 'error') &&
      typeof sdk?.haptics?.notificationOccurred === 'function'
    ) {
      void sdk.haptics.notificationOccurred(kind).catch(() => undefined)
      return
    }
  } catch {
    // Host doesn't expose haptics.
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(kind === 'success' ? [12, 36, 18] : 8)
    } catch {
      // Ignore browser vibration restrictions.
    }
  }
}

export function buildOpenInFarcasterUrl(): string {
  try {
    const domain = new URL(APP_URL).hostname
    return `https://farcaster.xyz/~/mini-apps/launch?domain=${encodeURIComponent(domain)}`
  } catch {
    return 'https://farcaster.xyz'
  }
}

export function buildZLimitUrl(ctx: ZLimitPromoContext): string | null {
  if (!ZLIMIT_URL) return null
  try {
    const url = new URL(ZLIMIT_URL)
    url.searchParams.set('ref', 'zsweep')
    url.searchParams.set('ctx', ctx)
    return url.toString()
  } catch {
    return `${ZLIMIT_URL}?ref=zsweep&ctx=${encodeURIComponent(ctx)}`
  }
}

export async function openExternalUrl(url: string, isMiniApp: boolean): Promise<void> {
  if (isMiniApp) {
    try {
      if (typeof sdk?.actions?.openUrl === 'function') {
        await sdk.actions.openUrl(url)
        return
      }
    } catch {
      // Fall through to window.open.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export async function openZLimitMiniApp(
  ctx: ZLimitPromoContext,
  isMiniApp: boolean,
): Promise<void> {
  const url = buildZLimitUrl(ctx)
  if (!url) return

  if (isMiniApp) {
    try {
      if (typeof sdk?.actions?.openMiniApp === 'function') {
        await sdk.actions.openMiniApp({ url })
        return
      }
    } catch {
      // Fall through to openUrl.
    }
  }

  await openExternalUrl(url, isMiniApp)
}

export async function promptAddMiniApp(): Promise<'added' | 'rejected' | 'unavailable'> {
  try {
    if (typeof sdk?.actions?.addMiniApp !== 'function') {
      return 'unavailable'
    }
    await sdk.actions.addMiniApp()
    return 'added'
  } catch {
    return 'rejected'
  }
}

export async function composeSweepCast(options: {
  summary: SweepReceiptSummary | null
  stats: SweepStatsResponse | null
  username: string | null
  isMiniApp: boolean
}): Promise<void> {
  const { summary, stats, username, isMiniApp } = options

  let text = 'Base wallet spotless 🧹'
  let embedUrl = APP_URL

  if (summary) {
    const topSuffix = stats?.topPct && stats.topPct <= 50 ? ` · top ${stats.topPct}% today` : ''
    text = `swept ${summary.count} dust ${summary.count === 1 ? 'token' : 'tokens'} → ${summary.amountLabel} ${summary.asset} in 1 tap 🧹${topSuffix}`

    const qs = buildReceiptQuery({
      username,
      amountOut: summary.amountLabel,
      asset: summary.asset,
      usdValue: summary.usdValue,
      count: summary.count,
      topPct: stats?.topPct ?? null,
      sweepNum: stats && stats.todayCount > 0 ? stats.todayCount : null,
      symbols: summary.tokenSymbols,
    })
    embedUrl = `${APP_URL}/?${qs}`
  }

  if (isMiniApp) {
    try {
      if (typeof sdk?.actions?.composeCast === 'function') {
        await sdk.actions.composeCast({
          text,
          embeds: [embedUrl],
          channelKey: 'base',
        })
        return
      }
    } catch {
      // Fall back to Warpcast compose intent below.
    }
  }

  const intentUrl = `https://warpcast.com/~/compose?text=${encodeURIComponent(
    text,
  )}&embeds[]=${encodeURIComponent(embedUrl)}&channelKey=base`
  window.open(intentUrl, '_blank', 'noopener,noreferrer')
}
