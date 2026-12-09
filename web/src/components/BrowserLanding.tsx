'use client'

import { SafeArea } from '@zyncdin/ui'
import { Wallet } from 'lucide-react'
import { useState } from 'react'
import { isAddress } from 'viem'
import { buildOpenInFarcasterUrl } from '@/lib/farcaster'
import { FarcasterArchGlyph } from './BrandGlyphs'
import { ZSweepLogo } from './ZSweepLogo'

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
  const [showPaste, setShowPaste] = useState(false)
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
    <div className="flex min-h-dvh flex-1 flex-col">
      <SafeArea edges={['top', 'start', 'end']} className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center px-5 pt-6 pb-56 text-center">
          <div style={{ filter: 'drop-shadow(0 0 30px rgba(99, 102, 241, 0.55))' }}>
            <ZSweepLogo size={72} />
          </div>

          <h1 className="zs-display mt-6 text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#eef1f7]">
            1-tap dust sweeper
          </h1>
          <p className="mt-2 text-[14.5px] text-[#8b93a7]">Base · ETH or USDC</p>

          {connectError && (
            <p className="mt-4 rounded-xl border border-[#f87171]/25 bg-[#f87171]/10 px-3 py-2 text-[12px] text-[#fca5a5]">
              {connectError}
            </p>
          )}
        </div>
      </SafeArea>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]">
        <SafeArea edges={['bottom']} className="zs-dock-fade">
          <div className="grid gap-2.5 px-5 pt-5 pb-6">
            <a
              href={buildOpenInFarcasterUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="zs-fc-btn flex h-[56px] w-full items-center justify-center gap-2 rounded-[19px] text-[16px] font-bold text-white transition active:scale-[0.985]"
            >
              <FarcasterArchGlyph size={18} />
              <span>Open in Farcaster</span>
            </a>

            {canUseEvmWallet && (
              <button
                type="button"
                disabled={isConnecting}
                onClick={onConnectWallet}
                className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[17px] border border-white/[0.13] bg-[#10131b] text-[15px] font-semibold text-[#eef1f7] transition hover:bg-[#171b26] active:scale-[0.985] disabled:opacity-50"
              >
                <Wallet className="h-[17px] w-[17px]" aria-hidden="true" />
                <span>{isConnecting ? 'Connecting…' : 'Connect wallet'}</span>
              </button>
            )}

            {showPaste ? (
              <form onSubmit={handlePasteSubmit} className="mt-1 space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value)
                      if (inputError) setInputError(null)
                    }}
                    placeholder="0x Base address"
                    aria-label="0x Base address"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.12] bg-[#10131b] px-3 font-mono text-[12px] text-[#eef1f7] placeholder:text-[#5d6477] focus:border-[#67e8f9]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-10 shrink-0 cursor-pointer rounded-xl bg-[#eef1f7] px-3.5 text-[13px] font-bold text-[#05060a]"
                  >
                    Scan
                  </button>
                </div>
                {inputError && (
                  <p className="px-1 text-center text-[11.5px] text-[#f87171]">{inputError}</p>
                )}
              </form>
            ) : (
              <div className="mt-1 flex items-center justify-center gap-5 text-[13px] font-semibold text-[#8b93a7]">
                <button
                  type="button"
                  onClick={onTryDemo}
                  className="cursor-pointer transition hover:text-[#eef1f7]"
                >
                  Try demo
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaste(true)}
                  className="cursor-pointer transition hover:text-[#eef1f7]"
                >
                  Paste address
                </button>
              </div>
            )}
          </div>
        </SafeArea>
      </div>
    </div>
  )
}
