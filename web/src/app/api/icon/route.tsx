import { ImageResponse } from 'next/og'
import { BRAND_CANVAS, ZSweepMarkArt } from '@/lib/brand-art'

// Farcaster app icon source: 1024x1024, full-bleed opaque canvas (no rounded/transparent corners).
// The manifest serves the alpha-free export `public/icon-1024.png`; regenerate it from this route
// with `scripts/generate-icon.ps1` after changing the artwork.
export async function GET() {
  return new ImageResponse(<ZSweepMarkArt size={1024} background={BRAND_CANVAS} />, {
    width: 1024,
    height: 1024,
  })
}
