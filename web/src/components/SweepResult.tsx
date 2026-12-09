'use client'

import { SafeArea } from '@zyncdin/ui'
import { ExternalLink, Plus, Trophy, Zap } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import type { Address } from 'viem'
import { openExternalUrl } from '@/lib/farcaster'
import { shortenAddress } from '@/lib/format'
import type { SweepReceiptSummary, SweepStatsResponse } from '@/lib/types'
import { FarcasterArchGlyph, SparkleGlyph } from './BrandGlyphs'
import { useCountUp } from './CountUp'
import { TokenStack } from './TokenAvatar'
import { ZLimitPromo } from './ZLimitPromo'

const CONFETTI_COLORS = ['#67E8F9', '#8B5CF6', '#5EF0A8', '#3C7DE6', '#FDE68A', '#F9A8D4'] as const

const BURST_PARTICLES = Array.from({ length: 24 }, (_, idx) => {
  const angle = (idx / 24) * Math.PI * 2
  const radius = 125 + (idx % 4) * 42
  return {
    id: idx,
    color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
    x: `${Math.round(Math.cos(angle) * radius)}px`,
    y: `${Math.round(Math.sin(angle) * radius * 0.8)}px`,
    delay: `${(0.1 + (idx % 5) * 0.04).toFixed(2)}s`,
    size: 8 + (idx % 3) * 4,
  }
})

const FALLING_PARTICLES = Array.from({ length: 14 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 7.2 + 3) % 98}%`,
  color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
  dur: `${5 + (idx % 4)}s`,
  delay: `${(-idx * 0.55).toFixed(2)}s`,
}))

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
  pfpUrl,
  summary,
  stats,
  isMiniApp,
  isAddedMiniApp,
  canShareCast,
  onCast,
  onAddMiniApp,
  onDone,
}: SweepResultProps) {
  const [pfpFailed, setPfpFailed] = useState(false)
  const decimals = summary.asset === 'ETH' ? 4 : 2
  const animatedOut = useCountUp(summary.amountRaw, 1250)
  const displayOut = summary.amountRaw > 0 ? animatedOut.toFixed(decimals) : summary.amountLabel

  const showTopPct = stats?.topPct !== null && stats?.topPct !== undefined && stats.topPct <= 50
  const badgePill =
    stats && stats.todayCount > 0
      ? `SWEEP #${stats.todayCount.toLocaleString('en-US')}`
      : 'BASE · 1-TAP'

  const durationDisplay = `${Math.max(0.5, summary.durationSec).toFixed(1)}s`
  const zLimitContext = summary.asset === 'ETH' ? 'success_eth' : 'success_usdc'

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      {/* Confetti Burst + Gentle Falling */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {FALLING_PARTICLES.map((p) => (
          <span
            key={`fall-${p.id}`}
            style={
              {
                left: p.left,
                backgroundColor: p.color,
                '--zs-dur': p.dur,
                '--zs-delay': p.delay,
              } as CSSProperties
            }
            className="zs-confetti-fall absolute -top-5 h-[11px] w-[6px] rounded-[2px] opacity-75"
          />
        ))}
        {BURST_PARTICLES.map((p) => (
          <span
            key={`burst-${p.id}`}
            style={
              {
                left: '50%',
                top: '30%',
                color: p.color,
                '--zs-x': p.x,
                '--zs-y': p.y,
                '--zs-delay': p.delay,
              } as CSSProperties
            }
            className="zs-confetti-burst absolute"
          >
            <SparkleGlyph size={p.size} />
          </span>
        ))}
      </div>

      {/* Sunburst Rays, Breathing Glow & Shockwaves */}
      <span
        aria-hidden="true"
        className="zs-rays zs-spin-rays pointer-events-none absolute top-[265px] left-1/2 -mt-[390px] -ml-[390px] h-[780px] w-[780px] rounded-full"
      />
      <span
        aria-hidden="true"
        className="zs-hglow pointer-events-none absolute top-[265px] left-1/2 -mt-[220px] -ml-[220px] h-[440px] w-[440px] rounded-full blur-[10px]"
      />
      <span
        aria-hidden="true"
        className="zs-shock pointer-events-none absolute top-[265px] left-1/2 -mt-[150px] -ml-[150px] h-[300px] w-[300px] rounded-full border-2 border-[#5ef0a8]/70"
      />
      <span
        aria-hidden="true"
        className="zs-shock-2 pointer-events-none absolute top-[265px] left-1/2 -mt-[150px] -ml-[150px] h-[300px] w-[300px] rounded-full border-2 border-[#8b5cf6]/60"
      />

      {/* Center Stage: Stamp + Holographic Sweep Card */}
      <SafeArea edges={['top', 'start', 'end']} className="relative z-10 flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center px-5 pt-10 pb-52 text-center">
          <div className="zs-stamp zs-display relative z-20 inline-flex items-center gap-2 rounded-[10px] border-2 border-[#5ef0a8] bg-[#07080c]/60 px-3.5 py-[7px] text-[15px] font-extrabold tracking-[0.16em] text-[#5ef0a8]">
            <SparkleGlyph size={12} />
            <span>CLEAN SWEEP</span>
            <SparkleGlyph size={12} />
          </div>

          <div className="zs-holo relative mt-6 w-full rounded-[26px] p-[1.5px]">
            <div className="zs-holo-in relative overflow-hidden rounded-[25px] px-[18px] pt-4 pb-[18px] text-left">
              {/* Top Row */}
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#eef1f7]">
                {pfpUrl && !pfpFailed ? (
                  // biome-ignore lint/performance/noImgElement: Farcaster user avatar URL from host context
                  <img
                    src={pfpUrl}
                    alt={username ? `@${username}` : 'Wallet'}
                    width={26}
                    height={26}
                    onError={() => setPfpFailed(true)}
                    className="h-[26px] w-[26px] shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      background:
                        'conic-gradient(from 210deg, #f9a8d4, #a78bfa, #67e8f9, #fde68a, #f9a8d4)',
                    }}
                    className="inline-flex h-[26px] w-[26px] shrink-0 rounded-full"
                  />
                )}
                <span className="truncate">
                  {username ? `@${username}` : shortenAddress(address, 4)}
                </span>
                <span className="ml-auto shrink-0 rounded-lg bg-white/[0.06] px-2 py-1 font-mono text-[11px] font-semibold tracking-[0.04em] text-[#8b93a7]">
                  {badgePill}
                </span>
              </div>

              {/* Count-up Hero Amount */}
              <div className="zs-display mt-5 flex items-baseline whitespace-nowrap font-extrabold leading-none tracking-[-0.05em] tabular-nums">
                <span className="zs-mint-grad text-[58px] sm:text-[62px]">+{displayOut}</span>
                <span className="ml-1.5 text-[24px] tracking-[-0.02em] text-[#bbf7d0]">
                  {summary.asset}
                </span>
              </div>

              {/* Sub-row: Token Stack + Count */}
              <div className="mt-3 flex items-center gap-2.5 text-[14px] text-[#8b93a7]">
                <TokenStack
                  items={summary.tokenIcons}
                  maxVisible={4}
                  size={24}
                  ringColor="#0b0d17"
                />
                <span className="truncate">
                  {summary.usdValue > 0 ? `${summary.usdLabel} from ` : 'From '}
                  {summary.count} {summary.count === 1 ? 'token' : 'tokens'}
                </span>
              </div>

              {/* Chips Row */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex h-7 items-center gap-1 rounded-[9px] bg-white/[0.07] px-2.5 text-[12px] font-semibold text-[#eef1f7]">
                  <Zap className="h-3 w-3 text-[#fbbf24]" aria-hidden="true" />
                  <span>1 tap</span>
                </span>

                <span className="inline-flex h-7 items-center rounded-[9px] bg-white/[0.07] px-2.5 font-mono text-[12px] font-semibold text-[#eef1f7]">
                  {durationDisplay}
                </span>

                {summary.skippedCount > 0 && (
                  <span className="inline-flex h-7 items-center rounded-[9px] bg-white/[0.07] px-2.5 text-[12px] font-semibold text-[#8b93a7]">
                    {summary.skippedCount} refunded
                  </span>
                )}

                {showTopPct && (
                  <span
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(251, 191, 36, 0.26), rgba(251, 191, 36, 0.06))',
                      boxShadow: 'inset 0 0 0 1px rgba(251, 191, 36, 0.35)',
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-[9px] px-2.5 text-[12px] font-semibold text-[#fde68a]"
                  >
                    <Trophy className="h-3 w-3" aria-hidden="true" />
                    <span>Top {stats.topPct}% today</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </SafeArea>

      {/* Bottom Dock: Delayed zLimit Banner + Pulsing Cast CTA + Quiet Links */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]">
        <SafeArea edges={['bottom']} className="zs-dock-fade">
          <div className="px-5 pt-3 pb-6">
            <div className="mb-2.5">
              <ZLimitPromo variant="slim" context={zLimitContext} isMiniApp={isMiniApp} delayed />
            </div>

            {canShareCast ? (
              <button
                type="button"
                onClick={onCast}
                className="zs-fc-btn zs-fc-pulse flex h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-[19px] text-[16px] font-bold text-white transition active:scale-[0.985]"
              >
                <FarcasterArchGlyph size={18} />
                <span>Cast it</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDone}
                className="zs-brand-cta relative flex h-[56px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[19px] text-[16px] font-bold text-[#05060a] transition active:scale-[0.985]"
              >
                <span>Done</span>
              </button>
            )}

            <div className="mt-3.5 flex items-center justify-center gap-5 text-[13px] font-semibold text-[#8b93a7]">
              {isMiniApp && !isAddedMiniApp && (
                <button
                  type="button"
                  onClick={onAddMiniApp}
                  className="inline-flex cursor-pointer items-center gap-1 transition hover:text-[#eef1f7]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add zSweep</span>
                </button>
              )}

              {summary.txHash && (
                <button
                  type="button"
                  onClick={() =>
                    void openExternalUrl(`https://basescan.org/tx/${summary.txHash}`, isMiniApp)
                  }
                  className="inline-flex cursor-pointer items-center gap-1 transition hover:text-[#eef1f7]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tx</span>
                </button>
              )}

              {canShareCast && (
                <button
                  type="button"
                  onClick={onDone}
                  className="inline-flex cursor-pointer items-center gap-1 transition hover:text-[#eef1f7]"
                >
                  <span>Done</span>
                </button>
              )}
            </div>
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
