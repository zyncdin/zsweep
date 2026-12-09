'use client'

import { cn, SafeArea } from '@zyncdin/ui'
import { ExternalLink, LogOut, Plus, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isAddress } from 'viem'
import {
  DUST_SWEEPER_ADDRESS,
  FEE_BPS,
  IS_SWEEPER_DEPLOYED,
  KYBERSWAP_ROUTER_V2,
} from '@/lib/config'
import { openExternalUrl } from '@/lib/farcaster'

const SLIPPAGE_OPTIONS = [
  { label: '0.5%', bps: 50 },
  { label: '1%', bps: 100 },
  { label: '2%', bps: 200 },
] as const

export interface SettingsSheetProps {
  open: boolean
  isMiniApp: boolean
  isAddedMiniApp: boolean
  isConnected: boolean
  isScanning: boolean
  slippageBps: number
  onChangeSlippage: (bps: number) => void
  onRescan: () => void
  onInspectAddress: (address: string) => void
  onInspectDemo: () => void
  onAddMiniApp: () => void
  onDisconnect: () => void
  onClose: () => void
}

export function SettingsSheet({
  open,
  isMiniApp,
  isAddedMiniApp,
  isConnected,
  isScanning,
  slippageBps,
  onChangeSlippage,
  onRescan,
  onInspectAddress,
  onInspectDemo,
  onAddMiniApp,
  onDisconnect,
  onClose,
}: SettingsSheetProps) {
  const [addressInput, setAddressInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  function handleSubmitAddress(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = addressInput.trim()
    if (!isAddress(trimmed)) {
      setInputError('Enter a valid 0x Base address.')
      return
    }
    setInputError(null)
    onInspectAddress(trimmed)
    setAddressInput('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-[430px] flex-col justify-end">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="zs-sheet-scrim absolute inset-0 cursor-default bg-[#030408]/65 backdrop-blur-[3px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="zs-sheet-up relative z-10 flex max-h-[85dvh] flex-col rounded-t-[30px] border-t border-white/[0.13] bg-[#0e1118] px-[18px] pt-2.5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-[5px] w-10 shrink-0 rounded-full bg-white/[0.13]"
        />

        <div className="flex items-center justify-between pb-3">
          <h2 className="zs-display text-[21px] font-bold tracking-[-0.02em] text-[#eef1f7]">
            Settings
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#8b93a7] hover:bg-white/[0.06] hover:text-[#eef1f7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto pb-2">
          {/* Max slippage */}
          <div className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#10131b] px-3.5 py-3">
            <span className="text-[13.5px] font-semibold text-[#eef1f7]">Max slippage</span>
            <div className="flex gap-1 rounded-xl bg-[#07080c] p-[3px]">
              {SLIPPAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.bps}
                  type="button"
                  onClick={() => onChangeSlippage(opt.bps)}
                  className={cn(
                    'h-7 cursor-pointer rounded-lg px-2.5 text-[12px] font-semibold transition',
                    slippageBps === opt.bps
                      ? 'bg-[#171b26] text-[#eef1f7] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.13)]'
                      : 'text-[#8b93a7] hover:text-[#eef1f7]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inspect another wallet */}
          <form
            onSubmit={handleSubmitAddress}
            className="space-y-2 rounded-2xl border border-white/[0.07] bg-[#10131b] p-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#eef1f7]">Scan another wallet</span>
              <button
                type="button"
                onClick={() => {
                  onInspectDemo()
                  onClose()
                }}
                className="cursor-pointer text-[12px] font-semibold text-[#67e8f9] hover:underline"
              >
                Try demo
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={addressInput}
                onChange={(e) => {
                  setAddressInput(e.target.value)
                  if (inputError) setInputError(null)
                }}
                placeholder="0x Base address"
                aria-label="0x Base address"
                className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#07080c] px-3 font-mono text-[12px] text-[#eef1f7] placeholder:text-[#5d6477] focus:border-[#67e8f9]/60 focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 shrink-0 cursor-pointer rounded-xl bg-[#eef1f7] px-3.5 text-[13px] font-bold text-[#05060a]"
              >
                Scan
              </button>
            </div>
            {inputError && <p className="text-[11.5px] text-[#f87171]">{inputError}</p>}
          </form>

          {/* Zero-custody contract safety */}
          <div className="space-y-1.5 rounded-2xl border border-white/[0.07] bg-[#10131b] p-3.5 text-[12px] leading-relaxed text-[#8b93a7]">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#eef1f7]">
              <ShieldCheck className="h-4 w-4 text-[#5ef0a8]" aria-hidden="true" />
              <span>Zero custody · {(FEE_BPS / 100).toFixed(1)}% fee</span>
            </div>
            <p>
              Ownerless contract. Holds $0 at rest. Failing swaps skip and refund automatically.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  void openExternalUrl(
                    `https://basescan.org/address/${KYBERSWAP_ROUTER_V2}`,
                    isMiniApp,
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#67e8f9] hover:underline"
              >
                <span>KyberSwap Router</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </button>
              {IS_SWEEPER_DEPLOYED && (
                <button
                  type="button"
                  onClick={() =>
                    void openExternalUrl(
                      `https://basescan.org/address/${DUST_SWEEPER_ADDRESS}`,
                      isMiniApp,
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#67e8f9] hover:underline"
                >
                  <span>DustSweeper</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid gap-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                onRescan()
                onClose()
              }}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/[0.09] bg-[#10131b] text-[13.5px] font-semibold text-[#eef1f7] transition hover:bg-[#171b26] disabled:opacity-50"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isScanning && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Rescan wallet</span>
            </button>

            {isMiniApp && !isAddedMiniApp && (
              <button
                type="button"
                onClick={() => {
                  onAddMiniApp()
                  onClose()
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#7c65c1]/40 bg-[#7c65c1]/15 text-[13.5px] font-semibold text-[#d8ccf8] transition hover:bg-[#7c65c1]/25"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add zSweep</span>
              </button>
            )}

            {!isMiniApp && isConnected && (
              <button
                type="button"
                onClick={() => {
                  onDisconnect()
                  onClose()
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#f87171]/25 bg-[#f87171]/10 text-[13.5px] font-semibold text-[#fca5a5] transition hover:bg-[#f87171]/15"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>

        <SafeArea edges={['bottom']}>
          <div className="h-5" />
        </SafeArea>
      </div>
    </div>
  )
}
