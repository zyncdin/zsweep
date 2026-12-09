'use client'

import { Button, cn, SafeArea } from '@zyncdin/ui'
import { ArrowUpRight, LogOut, Plus, RefreshCw, ShieldCheck, X } from 'lucide-react'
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
  feeBps?: number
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
  feeBps = FEE_BPS,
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
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="vault-sheet-scrim absolute inset-0 cursor-default bg-background/75 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-sheet-title"
        className="vault-sheet-up relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-2xl border border-border-strong bg-popover shadow-overlay sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2
            id="settings-sheet-title"
            className="text-[16px] font-semibold tracking-[-0.015em] text-popover-foreground"
          >
            Sweep settings
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            isIconOnly
            aria-label="Close"
            onPress={onClose}
            className="w-8 text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Max slippage */}
          <div className="vault-well flex items-center justify-between gap-3 rounded-xl px-4 py-3">
            <div>
              <p className="text-[13.5px] font-medium text-foreground">Max slippage</p>
              <p className="text-[12px] text-muted-foreground">Enforced per token on-chain</p>
            </div>
            <fieldset
              aria-label="Slippage tolerance"
              className="inline-flex gap-0.5 rounded-lg border border-border bg-background/80 p-0.5"
            >
              {SLIPPAGE_OPTIONS.map((opt) => {
                const active = slippageBps === opt.bps
                return (
                  <button
                    key={opt.bps}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeSlippage(opt.bps)}
                    className={cn(
                      'num h-7 cursor-pointer rounded-md px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                      active
                        ? 'bg-card text-foreground shadow-raised'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </fieldset>
          </div>

          {/* Inspect another wallet */}
          <form onSubmit={handleSubmitAddress} className="vault-well space-y-2.5 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="settings-inspect-addr"
                className="text-[13px] font-medium text-foreground"
              >
                Inspect another wallet
              </label>
              <button
                type="button"
                onClick={() => {
                  onInspectDemo()
                  onClose()
                }}
                className="cursor-pointer text-[12px] font-medium text-primary-soft-foreground hover:underline"
              >
                Sample wallet
              </button>
            </div>
            <div className="flex gap-2">
              <input
                id="settings-inspect-addr"
                type="text"
                value={addressInput}
                onChange={(e) => {
                  setAddressInput(e.target.value)
                  if (inputError) setInputError(null)
                }}
                placeholder="0x Base address"
                className="num h-9 min-w-0 flex-1 rounded-lg border border-border bg-background/85 px-3 text-[12.5px] text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/75 focus:border-primary/60"
              />
              <Button type="submit" variant="secondary" size="sm" className="shrink-0">
                <span>Scan</span>
              </Button>
            </div>
            {inputError && (
              <p role="alert" className="text-[12px] text-warning">
                {inputError}
              </p>
            )}
          </form>

          {/* Contract verification quick links */}
          <div className="rounded-xl border border-border bg-background/45 p-4 text-[12.5px] text-muted-foreground">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
              <span>Zero custody · {(feeBps / 100).toFixed(2)}% fee on output</span>
            </div>
            <p className="mt-1 leading-relaxed">
              Immutable, ownerless contract holding $0 at rest. Failing swaps skip and refund
              automatically.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  void openExternalUrl(
                    `https://basescan.org/address/${KYBERSWAP_ROUTER_V2}#code`,
                    isMiniApp,
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-primary-soft-foreground hover:underline"
              >
                <span>KyberSwap Router</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {IS_SWEEPER_DEPLOYED && (
                <button
                  type="button"
                  onClick={() =>
                    void openExternalUrl(
                      `https://basescan.org/address/${DUST_SWEEPER_ADDRESS}#code`,
                      isMiniApp,
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-primary-soft-foreground hover:underline"
                >
                  <span>DustSweeper</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="grid gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              isDisabled={isScanning}
              onPress={() => {
                onRescan()
                onClose()
              }}
              className="border border-border-strong"
            >
              <RefreshCw className={cn(isScanning && 'animate-spin')} aria-hidden="true" />
              <span>Rescan wallet</span>
            </Button>

            {isMiniApp && !isAddedMiniApp && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                onPress={() => {
                  onAddMiniApp()
                  onClose()
                }}
                className="border border-primary/40 bg-primary-soft text-primary-soft-foreground"
              >
                <Plus aria-hidden="true" />
                <span>Add zSweep to Farcaster</span>
              </Button>
            )}

            {!isMiniApp && isConnected && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                onPress={() => {
                  onDisconnect()
                  onClose()
                }}
                className="border border-destructive/30 bg-destructive-soft text-destructive-soft-foreground hover:bg-destructive-soft"
              >
                <LogOut aria-hidden="true" />
                <span>Disconnect wallet</span>
              </Button>
            )}
          </div>
        </div>

        <SafeArea edges={['bottom']}>
          <div className="h-2 sm:hidden" />
        </SafeArea>
      </div>
    </div>
  )
}
