'use client'

import { useId } from 'react'

export function SparkleGlyph({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.5l-2.4-7.1L2.5 11l7.1-2.4z" />
    </svg>
  )
}

export function EthGlyph({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 1.8 5.6 12.4 12 16.1l6.4-3.7z" />
      <path opacity="0.7" d="M12 17.4 5.6 13.7 12 22.2l6.4-8.5z" />
    </svg>
  )
}

export function FarcasterArchGlyph({
  size = 18,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.2 3.2h15.6v17.6h-3.9v-7.4a3.9 3.9 0 0 0-7.8 0v7.4H4.2z" />
    </svg>
  )
}

export function AssetCoin({ asset, size = 20 }: { asset: 'ETH' | 'USDC'; size?: number }) {
  if (asset === 'ETH') {
    return (
      <span
        style={{
          width: size,
          height: size,
          background: 'radial-gradient(circle at 30% 30%, #a5b0ff, #5b5fe0 60%, #33369a)',
        }}
        className="inline-flex shrink-0 items-center justify-center rounded-full text-white"
      >
        <EthGlyph size={Math.round(size * 0.6)} />
      </span>
    )
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.55)),
        background: 'radial-gradient(circle at 30% 30%, #7fb2ff, #2775CA 60%, #18508f)',
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-mono font-bold leading-none text-white"
    >
      $
    </span>
  )
}

export function ZLimitLogo({ size = 24, className }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const topId = `${uid}-top`
  const bottomId = `${uid}-bottom`
  const limitId = `${uid}-limit`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={topId} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3C7DE6" />
          <stop offset="1" stopColor="#5EB0E8" />
        </linearGradient>
        <linearGradient id={bottomId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#10E5A3" />
        </linearGradient>
        <linearGradient id={limitId} x1="13" y1="50" x2="87" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#10E5A3" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="22" fill="#0A0A0A" />
      <g transform="translate(18 15.8) scale(.64)">
        <path
          d="M50.21 1.96c5.73-4.67 14.18-.48 14.18 7.03v40.98s-60.08-.41-60.08-.41c-4.11-.06-5.87-5.38-2.65-8.01L50.21 1.96Z"
          fill={`url(#${topId})`}
        />
      </g>
      <g transform="translate(18 20.2) scale(.64)">
        <path
          d="M49.79 98.04c-5.73 4.67-14.18.48-14.18-7.03v-41.5s60.08.92 60.08.92c4.11.06 5.87 5.38 2.65 8.01l-48.55 39.6Z"
          fill={`url(#${bottomId})`}
        />
      </g>
      <rect x="13" y="48.5" width="74" height="3" rx="1.5" fill={`url(#${limitId})`} />
    </svg>
  )
}
