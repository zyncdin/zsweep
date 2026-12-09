'use client'

import { Button } from '@zyncdin/ui'
import { WalletAddressBadge } from '@zyncdin/web3-evm'
import { AlertTriangle, SlidersHorizontal, Wallet, X } from 'lucide-react'
import { useState } from 'react'
import type { Address } from 'viem'
import { IS_SWEEPER_DEPLOYED } from '@/lib/config'
import { ZSweepLogo } from './ZSweepLogo'

export interface VaultHeaderProps {
  activeAddress: Address | null
  username: string | null
  pfpUrl: string | null
  isPreview: boolean
  isConnected: boolean
  isConnecting: boolean
  isWrongChain: boolean
  isSwitching: boolean
  canUseEvmWallet: boolean
  onConnectWallet: () => void
  onSwitchChain: () => void
  onExitPreview?: () => void
  onOpenSettings?: () => void
}

export function VaultHeader({
  activeAddress,
  username,
  pfpUrl,
  isPreview,
  isConnected,
  isConnecting,
  isWrongChain,
  isSwitching,
  canUseEvmWallet,
  onConnectWallet,
  onSwitchChain,
  onExitPreview,
  onOpenSettings,
}: VaultHeaderProps) {
  const [pfpFailed, setPfpFailed] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-2 px-3.5 sm:h-16 sm:gap-3 sm:px-6">
        <a
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:gap-2.5"
          aria-label="zSweep home"
        >
          <ZSweepLogo size={28} className="shrink-0 rounded-[8px] shadow-raised sm:hidden" />
          <ZSweepLogo size={32} className="hidden shrink-0 rounded-[9px] shadow-raised sm:block" />
          <span className="text-[15.5px] font-semibold tracking-[-0.02em] text-foreground sm:text-[17px]">
            zSweep
          </span>
          <span className="hidden text-[13px] text-muted-foreground sm:inline">by zyncdin</span>
        </a>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden h-8 items-center gap-2 rounded-full border border-border bg-card/60 px-3 text-[12.5px] md:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                IS_SWEEPER_DEPLOYED ? 'bg-success' : 'bg-warning'
              }`}
              aria-hidden="true"
            />
            <span className="text-foreground">Base</span>
            <span className="h-3 w-px bg-border-strong" aria-hidden="true" />
            <span className={IS_SWEEPER_DEPLOYED ? 'text-success-soft-foreground' : 'text-warning'}>
              {IS_SWEEPER_DEPLOYED ? 'Live' : 'Preview'}
            </span>
          </div>

          {canUseEvmWallet && isConnected && isWrongChain && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isPending={isSwitching}
              onPress={onSwitchChain}
              className="border border-warning/40 bg-warning-soft text-warning-soft-foreground"
            >
              <AlertTriangle aria-hidden="true" />
              <span>{isSwitching ? 'Switching…' : 'Base'}</span>
            </Button>
          )}

          {activeAddress ? (
            <div className="flex min-w-0 items-center gap-1">
              {!isPreview && username ? (
                <div className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-card/80 pr-2.5 pl-1.5 text-[12.5px] font-medium text-foreground">
                  {pfpUrl && !pfpFailed ? (
                    // biome-ignore lint/performance/noImgElement: Farcaster host profile image
                    <img
                      src={pfpUrl}
                      alt={`@${username}`}
                      width={20}
                      height={20}
                      onError={() => setPfpFailed(true)}
                      className="h-5 w-5 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" />
                  )}
                  <span className="max-w-[92px] truncate sm:max-w-[130px]">@{username}</span>
                </div>
              ) : (
                <WalletAddressBadge address={activeAddress} size="sm" />
              )}

              {isPreview && onExitPreview && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label="Exit preview"
                  onPress={onExitPreview}
                  className="border border-border-strong px-2 text-muted-foreground hover:text-foreground sm:px-3"
                >
                  <span className="hidden sm:inline">Exit preview</span>
                  <X aria-hidden="true" />
                </Button>
              )}

              {onOpenSettings && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  isIconOnly
                  onPress={onOpenSettings}
                  aria-label="Sweep settings"
                  className="w-8 text-muted-foreground hover:text-foreground"
                >
                  <SlidersHorizontal aria-hidden="true" />
                </Button>
              )}
            </div>
          ) : canUseEvmWallet ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              isPending={isConnecting}
              onPress={onConnectWallet}
              className="font-semibold"
            >
              <Wallet aria-hidden="true" />
              <span>{isConnecting ? 'Connecting…' : 'Connect'}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  )
}
