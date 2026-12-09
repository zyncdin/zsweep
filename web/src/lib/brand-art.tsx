/**
 * zSweep mark for `next/og` ImageResponse renders (icon, splash). Plain JSX/SVG only (no hooks),
 * so it runs inside Satori. Matches `ZSweepLogo` artwork.
 */
export const BRAND_CANVAS = '#120F1D'

export function ZSweepMarkArt({
  size,
  background,
}: {
  size: number
  /** Solid full-bleed background (no rounded corners) or `null` for a transparent canvas. */
  background: string | null
}) {
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...(background ? { background } : {}),
      }}
    >
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="top" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3C7DE6" />
            <stop offset="1" stopColor="#67E8F9" />
          </linearGradient>
          <linearGradient id="bottom" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5EB0E8" />
            <stop offset=".5" stopColor="#6366F1" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <g transform="translate(18 18) scale(.64)">
          <path
            d="M50.21 1.96c5.73-4.67 14.18-.48 14.18 7.03v40.98s-60.08-.41-60.08-.41c-4.11-.06-5.87-5.38-2.65-8.01L50.21 1.96Z"
            fill="url(#top)"
          />
          <path
            d="M49.79 98.04c-5.73 4.67-14.18.48-14.18-7.03v-41.5s60.08.92 60.08.92c4.11.06 5.87 5.38 2.65 8.01l-48.55 39.6Z"
            fill="url(#bottom)"
          />
        </g>
        <path
          d="M75 16 L77.5 23.5 L85 26 L77.5 28.5 L75 36 L72.5 28.5 L65 26 L72.5 23.5 Z"
          fill="#E0F2FE"
        />
        <path d="M25 70 L29 74 L25 78 L21 74 Z" fill="#A78BFA" />
      </svg>
    </div>
  )
}
