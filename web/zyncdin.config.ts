import { defineBlueprint } from '@zyncdin/blueprint'

const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://zsweep.vercel.app').replace(
  /\/+$/,
  '',
)

export default defineBlueprint({
  id: 'dust-sweeper',
  name: 'zSweep — 1-Tap Base Dust Sweeper',
  topology: 'serverless-dapp',
  capabilities: ['ui', 'i18n', 'host', 'web3', 'edge'],
  surfaces: ['web', 'farcaster', 'base-app'],
  chains: ['base', 'evm'],
  i18n: {
    locales: ['en', 'fa'],
    defaultLocale: 'en',
    detectFromHost: true,
  },
  theme: { preset: 'zyncdin' },
  hostManifest: {
    farcaster: {
      homeUrl: `${APP_ORIGIN}/`,
      iconUrl: `${APP_ORIGIN}/api/icon`,
      splashImageUrl: `${APP_ORIGIN}/api/icon`,
      splashBackgroundColor: '#120f1d',
    },
  },
  pages: [
    {
      path: '/',
      blocks: [
        { type: 'web3.wallet-header', props: { showNetworkSwitch: true } },
        { type: 'web3.token-sweep', props: { defaultTargetToken: 'USDC' } },
        { type: 'host.share-action', props: { capability: 'host.shareCast' } },
      ],
    },
  ],
  publish: {
    instantHost: { enabled: true, slug: 'dust-sweeper' },
    deployTargets: ['vercel', 'cloudflare-pages'],
    defaultTarget: 'cloudflare-pages',
  },
})
