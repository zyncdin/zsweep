'use client'

import { useFarcasterMiniApp } from '@zyncdin/surface-farcaster'
import { useHasCapability } from '@zyncdin/surfaces'
import { Badge, Button } from '@zyncdin/ui'
import { WalletAddressBadge } from '@zyncdin/web3-evm'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from 'wagmi'
import { base } from 'wagmi/chains'
import { ZSweepLogo } from './ZSweepLogo'

export function Header() {
  const { address, isConnected, chainId } = useConnection()
  const connectors = useConnectors()
  const { mutate: connect, isPending: isConnecting } = useConnect()
  const { mutate: disconnect } = useDisconnect()
  const { mutate: switchChain, isPending: isSwitching } = useSwitchChain()
  const canUseEvmWallet = useHasCapability('wallet.evm')
  const prefersHostConnector = useHasCapability('host.readySignal')
  const { username } = useFarcasterMiniApp()
  const [connectError, setConnectError] = useState<string | null>(null)

  const isWrongChain = isConnected && chainId !== base.id

  function handleConnect() {
    setConnectError(null)
    const preferred = prefersHostConnector
      ? (connectors.find((c) => c.id.toLowerCase().includes('farcaster')) ?? connectors[0])
      : (connectors.find((c) => c.id === 'injected') ??
        connectors.find((c) => !c.id.toLowerCase().includes('farcaster')) ??
        connectors[0])

    if (!preferred) {
      setConnectError('No compatible wallet found in this browser.')
      return
    }

    connect(
      { connector: preferred, chainId: base.id },
      {
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Connection cancelled'
          if (!msg.toLowerCase().includes('rejected') && !msg.toLowerCase().includes('denied')) {
            setConnectError(msg.slice(0, 100))
          }
        },
      },
    )
  }

  return (
    <header className="border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <ZSweepLogo size={34} className="shrink-0 shadow-raised" />
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-bold tracking-tight text-foreground">zSweep</span>
            <Badge color="accent" variant="outline" size="sm" dot>
              Base
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!canUseEvmWallet ? null : isWrongChain ? (
            <Button
              variant="danger-soft"
              size="sm"
              isPending={isSwitching}
              onPress={() => switchChain({ chainId: base.id })}
              className="rounded-full"
            >
              {isSwitching ? 'Switching…' : 'Switch to Base'}
            </Button>
          ) : isConnected && address ? (
            <>
              {username ? (
                <Badge color="success" variant="soft" size="md" dot title={address}>
                  <span className="font-mono">@{username}</span>
                </Badge>
              ) : (
                <WalletAddressBadge address={address} head={4} tail={4} size="md" />
              )}
              <Button
                variant="secondary"
                size="sm"
                isIconOnly
                aria-label="Disconnect wallet"
                onPress={() => disconnect()}
                className="rounded-full text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              isPending={isConnecting}
              onPress={handleConnect}
              className="rounded-full"
            >
              {isConnecting ? 'Connecting…' : 'Connect'}
            </Button>
          )}
        </div>
      </div>

      {connectError && (
        <div className="border-t border-destructive/25 bg-destructive-soft px-4 py-2 text-center text-xs text-destructive-soft-foreground">
          {connectError}
        </div>
      )}
    </header>
  )
}
