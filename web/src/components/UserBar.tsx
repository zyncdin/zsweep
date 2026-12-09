'use client'

import { Button } from '@zyncdin/ui'
import { SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import type { Address } from 'viem'
import { shortenAddress } from '@/lib/format'

export interface UserBarProps {
  address: Address
  username: string | null
  pfpUrl: string | null
  isPreview: boolean
  onExitPreview?: () => void
  onOpenSettings: () => void
}

export function UserBar({
  address,
  username,
  pfpUrl,
  isPreview,
  onExitPreview,
  onOpenSettings,
}: UserBarProps) {
  const [pfpFailed, setPfpFailed] = useState(false)

  return (
    <div className="flex w-full items-center gap-2.5 text-left">
      {pfpUrl && !pfpFailed && !isPreview ? (
        // biome-ignore lint/performance/noImgElement: Farcaster user avatar URL from host context
        <img
          src={pfpUrl}
          alt={username ? `@${username}` : 'Wallet avatar'}
          width={32}
          height={32}
          onError={() => setPfpFailed(true)}
          className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-border-strong"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-3 text-[11px] font-semibold text-foreground"
        >
          {address.slice(2, 4).toUpperCase()}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold leading-tight text-foreground">
            {isPreview
              ? shortenAddress(address, 4)
              : username
                ? `@${username}`
                : shortenAddress(address, 4)}
          </span>
          {isPreview && (
            <span className="rounded-md border border-border bg-surface-3 px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
              Preview
            </span>
          )}
        </div>
        <div className="num mt-0.5 truncate text-[11.5px] text-muted-foreground">
          {isPreview ? 'Read-only scan' : shortenAddress(address, 4)}
        </div>
      </div>

      {isPreview && onExitPreview && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onPress={onExitPreview}
          className="border border-border-strong"
        >
          <span>Exit</span>
          <X aria-hidden="true" />
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label="Settings"
        onPress={onOpenSettings}
        className="w-8 text-muted-foreground hover:text-foreground"
      >
        <SlidersHorizontal aria-hidden="true" />
      </Button>
    </div>
  )
}
