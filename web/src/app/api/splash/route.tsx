import { ImageResponse } from 'next/og'
import { ZSweepMarkArt } from '@/lib/brand-art'

// Farcaster splash image: 200x200, shown centered on `splashBackgroundColor` (#120f1d).
export async function GET() {
  return new ImageResponse(<ZSweepMarkArt size={200} background={null} />, {
    width: 200,
    height: 200,
  })
}
