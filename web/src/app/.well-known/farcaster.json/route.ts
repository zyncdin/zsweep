import { buildBaseAppManifestExtras } from '@zyncdin/surface-base-app'
import { createFarcasterManifestHandler, isFarcasterJfsEnvelope } from '@zyncdin/surface-farcaster'
import { APP_URL } from '@/lib/config'

export const dynamic = 'force-dynamic'

function readAccountAssociation() {
  const header =
    process.env.NEXT_PUBLIC_FARCASTER_HEADER?.trim() ||
    process.env.FARCASTER_HEADER?.trim() ||
    process.env.FARCASTER_ACCOUNT_ASSOCIATION_HEADER?.trim() ||
    ''
  const payload =
    process.env.NEXT_PUBLIC_FARCASTER_PAYLOAD?.trim() ||
    process.env.FARCASTER_PAYLOAD?.trim() ||
    process.env.FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD?.trim() ||
    ''
  const signature =
    process.env.NEXT_PUBLIC_FARCASTER_SIGNATURE?.trim() ||
    process.env.FARCASTER_SIGNATURE?.trim() ||
    process.env.FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE?.trim() ||
    ''

  if (!header || !payload || !signature) return undefined
  const candidate = { header, payload, signature }
  return isFarcasterJfsEnvelope(candidate) ? candidate : undefined
}

/** Base Build owner address(es) for Base App verification (`baseBuilder.allowedAddresses`). */
function readBaseBuilderAddresses(): string[] {
  return (
    process.env.BASE_BUILDER_ADDRESSES ??
    process.env.NEXT_PUBLIC_BASE_BUILDER_ADDRESSES ??
    ''
  )
    .split(',')
    .map((addr) => addr.trim())
    .filter((addr) => addr.length > 0)
}

export async function GET(): Promise<Response> {
  const accountAssociation = readAccountAssociation()
  const baseAppExtras = buildBaseAppManifestExtras({
    network: 'mainnet',
    primaryCategory: 'finance',
    tags: ['base', 'defi', 'sweeper', 'dust', 'swap'],
    subtitle: '1-Tap Base Dust Sweeper',
    tagline: 'One-tap Base wallet cleanup',
    ogTitle: 'zSweep: Base Dust Sweeper',
    ogDescription:
      'Sweep up to 15 Base ERC-20 dust tokens into ETH or USDC in one tap. Immutable zero-custody contract.',
    ogImageUrl: `${APP_URL}/api/og`,
    allowedAddresses: readBaseBuilderAddresses(),
  })

  const handler = createFarcasterManifestHandler({
    manifestKey: 'miniapp',
    version: '1',
    name: 'zSweep',
    homeUrl: APP_URL,
    iconUrl: `${APP_URL}/icon-1024.png`,
    imageUrl: `${APP_URL}/api/og`,
    buttonTitle: 'Sweep Base Dust',
    splashImageUrl: `${APP_URL}/api/splash`,
    splashBackgroundColor: '#120f1d',
    subtitle: '1-Tap Base Dust Sweeper',
    description:
      'Convert leftover Base ERC-20 dust tokens into ETH or USDC in one tap. Zero custody, whitelisted KyberSwap router, automatic honeypot skip.',
    primaryCategory: 'finance',
    tags: ['base', 'defi', 'sweeper', 'dust', 'swap'],
    heroImageUrl: `${APP_URL}/api/og`,
    tagline: 'One-tap Base wallet cleanup',
    ogTitle: 'zSweep: Base Dust Sweeper',
    ogDescription:
      'Sweep up to 15 Base ERC-20 dust tokens into ETH or USDC in one tap. Immutable zero-custody contract.',
    ogImageUrl: `${APP_URL}/api/og`,
    requiredChains: baseAppExtras.requiredChains,
    ...(accountAssociation !== undefined ? { accountAssociation } : {}),
    ...(baseAppExtras.baseBuilder !== undefined
      ? { extraFields: { baseBuilder: baseAppExtras.baseBuilder } }
      : {}),
    cacheControl: 'public, max-age=300',
  })

  return handler()
}
