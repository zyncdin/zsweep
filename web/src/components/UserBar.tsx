'use client'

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
          width={34}
          height={34}
          onError={() => setPfpFailed(true)}
          className="zs-pfp-ring h-[34px] w-[34px] shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          style={{
            background: 'conic-gradient(from 210deg, #f9a8d4, #a78bfa, #67e8f9, #fde68a, #f9a8d4)',
          }}
          className="zs-pfp-ring relative inline-flex h-[34px] w-[34px] shrink-0 rounded-full"
        />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14.5px] font-bold leading-tight text-[#eef1f7]">
            {isPreview
              ? shortenAddress(address, 4)
              : username
                ? `@${username}`
                : shortenAddress(address, 4)}
          </span>
          {isPreview && (
            <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#8b93a7]">
              Preview
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate font-mono text-[11px] font-medium text-[#8b93a7]">
          {isPreview ? 'Read-only scan' : shortenAddress(address, 4)}
        </div>
      </div>

      {isPreview && onExitPreview && (
        <button
          type="button"
          onClick={onExitPreview}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-white/[0.08] bg-[#10131b] px-2.5 text-[12px] font-semibold text-[#8b93a7] transition hover:text-[#eef1f7]"
        >
          <span>Exit</span>
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        aria-label="Settings"
        onClick={onOpenSettings}
        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#8b93a7] transition hover:bg-white/[0.05] hover:text-[#eef1f7]"
      >
        <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </div>
  )
}
