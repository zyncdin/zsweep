'use client'

import { SafeArea } from '@zyncdin/ui'
import { Plus, RefreshCw } from 'lucide-react'
import type { Address } from 'viem'
import { FarcasterArchGlyph, SparkleGlyph } from './BrandGlyphs'
import { UserBar } from './UserBar'
import { ZLimitPromo } from './ZLimitPromo'

const ORB_SPARKLES = [
  { left: '6%', top: '12%', size: 14, delay: '0s' },
  { left: '86%', top: '8%', size: 11, delay: '-0.8s' },
  { left: '90%', top: '72%', size: 16, delay: '-1.4s' },
  { left: '2%', top: '78%', size: 10, delay: '-0.4s' },
] as const

export interface CleanScreenProps {
  address: Address
  username: string | null
  pfpUrl: string | null
  isPreview: boolean
  isMiniApp: boolean
  isAddedMiniApp: boolean
  canShareCast: boolean
  hiddenAboveFilterCount: number
  isScanning: boolean
  onShowAllTokens: () => void
  onRescan: () => void
  onAddMiniApp: () => void
  onCast: () => void
  onExitPreview: () => void
  onOpenSettings: () => void
}

export function CleanScreen({
  address,
  username,
  pfpUrl,
  isPreview,
  isMiniApp,
  isAddedMiniApp,
  canShareCast,
  hiddenAboveFilterCount,
  isScanning,
  onShowAllTokens,
  onRescan,
  onAddMiniApp,
  onCast,
  onExitPreview,
  onOpenSettings,
}: CleanScreenProps) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <SafeArea edges={['top', 'start', 'end']} className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center px-5 pt-4 pb-24 text-center">
          <UserBar
            address={address}
            username={username}
            pfpUrl={pfpUrl}
            isPreview={isPreview}
            onExitPreview={onExitPreview}
            onOpenSettings={onOpenSettings}
          />

          <div className="zs-clean-orb relative mt-12 mb-5 flex h-[132px] w-[132px] items-center justify-center rounded-full">
            {ORB_SPARKLES.map((sp) => (
              <span
                key={`${sp.left}-${sp.top}`}
                aria-hidden="true"
                style={{ left: sp.left, top: sp.top, animationDelay: sp.delay }}
                className="zs-twinkle absolute text-[#e0f2fe]"
              >
                <SparkleGlyph size={sp.size} />
              </span>
            ))}
            <SparkleGlyph size={48} className="text-[#e0f2fe]" />
          </div>

          <h1 className="zs-display text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#eef1f7]">
            All clean.
          </h1>
          <p className="mt-2 text-[14.5px] text-[#8b93a7]">
            {hiddenAboveFilterCount > 0 ? 'No dust under $10.' : 'No dust on Base.'}
          </p>

          {hiddenAboveFilterCount > 0 && (
            <button
              type="button"
              onClick={onShowAllTokens}
              className="mt-3 cursor-pointer rounded-full border border-[#67e8f9]/30 bg-[#67e8f9]/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#67e8f9] transition hover:bg-[#67e8f9]/15"
            >
              Show all {hiddenAboveFilterCount} tokens
            </button>
          )}

          <div className="mt-8 w-full">
            <ZLimitPromo variant="card" context="clean" isMiniApp={isMiniApp} />
          </div>
        </div>
      </SafeArea>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]">
        <SafeArea edges={['bottom']} className="zs-dock-fade">
          <div className="px-5 pt-4 pb-6">
            <div className="flex items-center justify-center gap-6 text-[13px] font-semibold text-[#8b93a7]">
              {isMiniApp && !isAddedMiniApp && (
                <button
                  type="button"
                  onClick={onAddMiniApp}
                  className="inline-flex cursor-pointer items-center gap-1.5 transition hover:text-[#eef1f7]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add zSweep</span>
                </button>
              )}
              {canShareCast && (
                <button
                  type="button"
                  onClick={onCast}
                  className="inline-flex cursor-pointer items-center gap-1.5 transition hover:text-[#eef1f7]"
                >
                  <FarcasterArchGlyph size={13} />
                  <span>Cast</span>
                </button>
              )}
              <button
                type="button"
                disabled={isScanning}
                onClick={onRescan}
                className="inline-flex cursor-pointer items-center gap-1.5 transition hover:text-[#eef1f7] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Rescan</span>
              </button>
            </div>
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
