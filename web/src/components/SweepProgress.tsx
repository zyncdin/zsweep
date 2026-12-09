'use client'

import { SafeArea } from '@zyncdin/ui'
import type { CSSProperties } from 'react'
import type { OutputAsset, TokenBalance } from '@/lib/types'
import { EthGlyph } from './BrandGlyphs'
import { TokenAvatar } from './TokenAvatar'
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
  const orbitTokens = tokens.slice(0, 12)
  const count = Math.max(1, orbitTokens.length)

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <SafeArea edges={['top', 'start', 'end']} className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center px-5 pb-32 text-center">
          <div className="relative mb-5 h-[250px] w-[250px]">
            <span
              aria-hidden="true"
              className="zs-spin-slow absolute inset-[18px] rounded-full border border-dashed border-[#67e8f9]/20"
            />

            {orbitTokens.map((token, idx) => {
              const angle = `${Math.round((idx * 360) / count)}deg`
              const delay = `${(-idx * 0.19).toFixed(2)}s`
              const style = {
                '--zs-angle': angle,
                '--zs-radius': '106px',
                '--zs-delay': delay,
              } as CSSProperties

              return (
                <span
                  key={token.address}
                  aria-hidden="true"
                  style={style}
                  className="zs-suck-orb absolute top-1/2 left-1/2"
                >
                  <TokenAvatar symbol={token.symbol} iconUrl={token.iconUrl} size={28} />
                </span>
              )
            })}

            {outputAsset === 'ETH' ? (
              <span
                aria-hidden="true"
                style={{
                  background: 'radial-gradient(circle at 30% 28%, #b8c0ff, #6266ea 55%, #2f3290)',
                  boxShadow: '0 0 0 6px rgba(99, 102, 241, 0.12), 0 0 70px rgba(99, 102, 241, 0.7)',
                }}
                className="zs-throb absolute top-1/2 left-1/2 z-[2] -mt-[44px] -ml-[44px] flex h-[88px] w-[88px] items-center justify-center rounded-full text-white"
              >
                <EthGlyph size={40} />
              </span>
            ) : (
              <span
                aria-hidden="true"
                style={{
                  background: 'radial-gradient(circle at 30% 28%, #9cc5ff, #2775CA 55%, #174a85)',
                  boxShadow: '0 0 0 6px rgba(39, 117, 202, 0.14), 0 0 70px rgba(39, 117, 202, 0.7)',
                }}
                className="zs-throb absolute top-1/2 left-1/2 z-[2] -mt-[44px] -ml-[44px] flex h-[88px] w-[88px] items-center justify-center rounded-full font-mono text-[34px] font-bold text-white"
              >
                $
              </span>
            )}
          </div>

          <h1 className="zs-display text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#eef1f7]">
            Sweeping…
          </h1>
          <p className="mt-2 text-[14.5px] text-[#8b93a7]">
            {awaitingSignature ? 'Confirm in wallet' : '~2s on Base'}
          </p>
        </div>
      </SafeArea>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]">
        <SafeArea edges={['bottom']} className="zs-dock-fade">
          <div className="px-5 pt-5 pb-6">
            <ZLimitPromo variant="slim" context="sweeping" isMiniApp={isMiniApp} />
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
