import { getLocaleDirection } from '@zyncdin/i18n'
import { buildFarcasterEmbedMetadata } from '@zyncdin/surface-farcaster'
import type { Metadata, Viewport } from 'next'
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import { Providers } from '@/components/Providers'
import { APP_URL } from '@/lib/config'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
})

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
})

const embed = buildFarcasterEmbedMetadata({
  appName: 'zSweep',
  url: APP_URL,
  imageUrl: `${APP_URL}/api/og`,
  buttonTitle: 'Sweep your dust',
  splashImageUrl: `${APP_URL}/api/splash`,
  splashBackgroundColor: '#120f1d',
})

export const metadata: Metadata = {
  title: 'zSweep — Non-Custodial Base Dust Sweeper | zyncdin',
  description:
    'Batch leftover Base ERC-20 dust tokens into clean ETH or USDC in one transaction. Zero custody, whitelisted KyberSwap router, automatic honeypot skip.',
  icons: {
    icon: '/icon.svg',
    apple: '/logo-zsweep.png',
  },
  openGraph: {
    title: 'zSweep — Non-Custodial Base Dust Sweeper',
    description:
      'Consolidate leftover Base ERC-20 dust into ETH or USDC in one transaction. Zero custody, isolated swaps, automatic honeypot skipping.',
    url: APP_URL,
    images: [`${APP_URL}/api/og`],
  },
  other: embed.metaTags,
}

export const viewport: Viewport = {
  themeColor: '#090b10',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html
      lang="en"
      dir={getLocaleDirection('en')}
      className={`${jakarta.variable} ${jetbrains.variable} dark`}
    >
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
