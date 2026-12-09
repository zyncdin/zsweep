import { buildFarcasterEmbedMetadata } from '@zyncdin/surface-farcaster'
import { SurfaceFrame } from '@zyncdin/ui'
import type { Metadata } from 'next'
import { SweeperApp } from '@/components/SweeperApp'
import { APP_URL } from '@/lib/config'
import { buildReceiptQuery, parseReceiptParams } from '@/lib/receipt-params'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<Metadata> {
  const sp = await searchParams
  const receipt = parseReceiptParams(sp)

  if (!receipt) {
    return {}
  }

  const ogQuery = buildReceiptQuery({
    username: receipt.username,
    amountOut: receipt.amountOut,
    asset: receipt.asset,
    usdValue: receipt.usdLabel ? Number.parseFloat(receipt.usdLabel.replace('$', '')) : null,
    count: receipt.count,
    topPct: receipt.topPct,
    sweepNum: receipt.sweepNum,
    symbols: receipt.symbols,
  })

  const imageUrl = `${APP_URL}/api/og?${ogQuery}`
  const title = receipt.username
    ? `@${receipt.username} swept ${receipt.count} tokens → +${receipt.amountOut} ${receipt.asset} | zSweep`
    : `Swept ${receipt.count} tokens → +${receipt.amountOut} ${receipt.asset} | zSweep`

  const embed = buildFarcasterEmbedMetadata({
    appName: 'zSweep',
    url: APP_URL,
    imageUrl,
    buttonTitle: 'Sweep your dust',
    splashImageUrl: `${APP_URL}/api/splash`,
    splashBackgroundColor: '#120f1d',
  })

  return {
    title,
    openGraph: {
      title,
      description: 'Sweep your Base dust into ETH or USDC in one tap.',
      url: APP_URL,
      images: [imageUrl],
    },
    other: embed.metaTags,
  }
}

export default function HomePage() {
  return (
    <SurfaceFrame className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#07080c] sm:border-x sm:border-white/[0.07]">
      <SweeperApp />
    </SurfaceFrame>
  )
}
