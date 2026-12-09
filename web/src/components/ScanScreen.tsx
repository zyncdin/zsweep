'use client'

import { SafeArea } from '@zyncdin/ui'
import { TokenAvatar } from './TokenAvatar'
import { ZSweepLogo } from './ZSweepLogo'

const RADAR_BLIPS = [
  { symbol: 'DEGEN', left: '14%', top: '20%', size: 24 },
  { symbol: 'HIGHER', left: '76%', top: '12%', size: 20 },
  { symbol: 'TOSHI', left: '84%', top: '66%', size: 22 },
  { symbol: 'AERO', left: '10%', top: '72%', size: 18 },
  { symbol: 'BRETT', left: '50%', top: '88%', size: 16 },
] as const

export function ScanScreen({ phase }: { phase: 'connecting' | 'scanning' }) {
  return (
    <SafeArea edges={['top', 'bottom', 'start', 'end']} className="flex min-h-dvh flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center px-5 pb-10 text-center">
        <div className="relative mb-9 h-[220px] w-[220px]">
          <span
            aria-hidden="true"
            className="zs-radar-ring absolute inset-0 rounded-full border border-[#67e8f9]/35"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: '-0.85s' }}
            className="zs-radar-ring absolute inset-0 rounded-full border border-[#67e8f9]/35"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: '-1.7s' }}
            className="zs-radar-ring absolute inset-0 rounded-full border border-[#67e8f9]/35"
          />
          <span
            aria-hidden="true"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(103, 232, 249, 0.28), rgba(99, 102, 241, 0.06) 22%, transparent 30%)',
            }}
            className="zs-spin-beam absolute inset-0 rounded-full"
          />

          {RADAR_BLIPS.map((blip) => (
            <span
              key={blip.symbol}
              aria-hidden="true"
              style={{ left: blip.left, top: blip.top }}
              className="absolute"
            >
              <TokenAvatar symbol={blip.symbol} size={blip.size} />
            </span>
          ))}

          <span
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ filter: 'drop-shadow(0 0 24px rgba(99, 102, 241, 0.6))' }}
          >
            <ZSweepLogo size={64} />
          </span>
        </div>

        <h1 className="zs-display text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#eef1f7]">
          {phase === 'connecting' ? 'Connecting…' : 'Finding dust…'}
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#8b93a7]">No signature needed.</p>
      </div>
    </SafeArea>
  )
}
