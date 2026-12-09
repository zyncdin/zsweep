import { type NextRequest, NextResponse } from 'next/server'
import { type Address, erc20Abi, formatUnits, getAddress, isAddress } from 'viem'
import { BASE_CHAIN_ID } from '@/lib/config'
import { basePublicClient } from '@/lib/onchain'
import { fetchDefiLlamaPrices } from '@/lib/prices'
import { createRateLimiter } from '@/lib/rate-limit'
import type { TokenBalance, TokenScanResponse } from '@/lib/types'

export const dynamic = 'force-dynamic'

const checkTokensRateLimit = createRateLimiter({ maxRequests: 20, windowMs: 60_000 })

function parseHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  try {
    const url = new URL(raw.trim())
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

interface RegistryToken {
  address: Address
  symbol: string
  name: string
  decimals: number
  iconUrl: string | null
}

interface RawTokenListEntry {
  chainId?: number
  address?: string
  symbol?: string
  name?: string
  decimals?: number
  logoURI?: string
}

interface RawTokenList {
  tokens?: RawTokenListEntry[]
}

const TOKEN_LIST_URLS = [
  'https://static.optimism.io/optimism.tokenlist.json',
  'https://tokens.coingecko.com/base/all.json',
] as const

const TOKEN_LIST_TTL_MS = 15 * 60 * 1000

const FALLBACK_BASE_TOKENS: RegistryToken[] = [
  {
    address: '0x4200000000000000000000000000000000000006',
    symbol: 'WETH',
    name: 'Wrapped Ether',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    iconUrl: null,
  },
  {
    address: '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA',
    symbol: 'USDbC',
    name: 'USD Base Coin',
    decimals: 6,
    iconUrl: null,
  },
  {
    address: '0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22',
    symbol: 'cbETH',
    name: 'Coinbase Wrapped Staked ETH',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf',
    symbol: 'cbBTC',
    name: 'Coinbase Wrapped BTC',
    decimals: 8,
    iconUrl: null,
  },
  {
    address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb',
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x940181a94A35A4569E4529A3CDfB74e38FD98631',
    symbol: 'AERO',
    name: 'Aerodrome',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed',
    symbol: 'DEGEN',
    name: 'Degen',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x532f27101965dd16442E59d40670FaF5eBB142E4',
    symbol: 'BRETT',
    name: 'Brett',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4',
    symbol: 'TOSHI',
    name: 'Toshi',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b',
    symbol: 'VIRTUAL',
    name: 'Virtual Protocol',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xA88594D404727625A9437C3f886C7643872296AE',
    symbol: 'WELL',
    name: 'Moonwell',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xBAa5CC21fd487B8Fcc2F632f3F4E8D37262a0842',
    symbol: 'MORPHO',
    name: 'Morpho Token',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xc3De830EA07524a0761646a6a4e4be0e114a3C83',
    symbol: 'UNI',
    name: 'Uniswap',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x88Fb150BDc53A65fe94Dea0c9BA0a6dAf8C6e196',
    symbol: 'LINK',
    name: 'ChainLink Token',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0x63706e401c06ac8513145b7687A14804d17f814b',
    symbol: 'AAVE',
    name: 'Aave Token',
    decimals: 18,
    iconUrl: null,
  },
  {
    address: '0xc5fecC3a29Fb57B5024eEc8a2239d4621e111CBE',
    symbol: '1INCH',
    name: '1INCH Token',
    decimals: 18,
    iconUrl: null,
  },
]

let cachedTokenList: { tokens: RegistryToken[]; expiresAt: number } | null = null

async function fetchTokenListJson(url: string): Promise<RawTokenListEntry[]> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Token list HTTP ${res.status}`)
  }
  const json = (await res.json()) as RawTokenList
  return Array.isArray(json.tokens) ? json.tokens : []
}

async function getBaseTokenList(): Promise<RegistryToken[]> {
  const now = Date.now()
  if (cachedTokenList && cachedTokenList.expiresAt > now) {
    return cachedTokenList.tokens
  }

  const settled = await Promise.allSettled(TOKEN_LIST_URLS.map((url) => fetchTokenListJson(url)))

  const dedup = new Map<string, RegistryToken>()

  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue
    for (const entry of outcome.value) {
      if (entry.chainId !== BASE_CHAIN_ID || !entry.address || !isAddress(entry.address)) {
        continue
      }
      const normalized = getAddress(entry.address)
      const key = normalized.toLowerCase()
      if (dedup.has(key)) continue

      const dec =
        typeof entry.decimals === 'number' &&
        Number.isInteger(entry.decimals) &&
        entry.decimals >= 0 &&
        entry.decimals <= 36
          ? entry.decimals
          : 18

      const iconUrl = parseHttpsUrl(entry.logoURI)

      dedup.set(key, {
        address: normalized,
        symbol: (entry.symbol?.trim() || 'UNKNOWN').slice(0, 24),
        name: (entry.name?.trim() || 'Unknown ERC-20').slice(0, 64),
        decimals: dec,
        iconUrl,
      })
    }
  }

  // Always ensure core Base tokens are present even if external token list CDNs fail.
  for (const fallbackToken of FALLBACK_BASE_TOKENS) {
    const key = fallbackToken.address.toLowerCase()
    if (!dedup.has(key)) {
      dedup.set(key, fallbackToken)
    }
  }

  const tokens = Array.from(dedup.values())
  cachedTokenList = {
    tokens,
    expiresAt: now + TOKEN_LIST_TTL_MS,
  }
  return tokens
}

export async function GET(request: NextRequest) {
  const limit = checkTokensRateLimit(request)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many scan requests. Please wait a moment and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfterSec),
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  const rawAddress = request.nextUrl.searchParams.get('address')?.trim() ?? ''

  if (!isAddress(rawAddress)) {
    return NextResponse.json(
      { error: 'Provide a valid Base wallet address (?address=0x...)' },
      { status: 400 },
    )
  }

  const checksumAddress = getAddress(rawAddress)

  try {
    const registry = await getBaseTokenList()

    const multicallResults = await basePublicClient.multicall({
      allowFailure: true,
      batchSize: 4096,
      contracts: registry.map((token) => ({
        address: token.address,
        abi: erc20Abi,
        functionName: 'balanceOf' as const,
        args: [checksumAddress] as const,
      })),
    })

    const held: Array<{ token: RegistryToken; rawBalance: bigint }> = []
    for (let i = 0; i < multicallResults.length; i++) {
      const item = multicallResults[i]
      if (item.status === 'success' && typeof item.result === 'bigint' && item.result > 0n) {
        held.push({ token: registry[i], rawBalance: item.result })
      }
    }

    const priceMap = await fetchDefiLlamaPrices(held.map((h) => h.token.address))

    const tokens: TokenBalance[] = held.map(({ token, rawBalance }) => {
      const balanceHuman = formatUnits(rawBalance, token.decimals)
      const usdPrice = priceMap.get(token.address.toLowerCase()) ?? null
      const numericBalance = Number(balanceHuman)
      const usdValue =
        usdPrice !== null && Number.isFinite(numericBalance) ? numericBalance * usdPrice : null

      return {
        address: token.address,
        symbol: token.symbol,
        name: token.name,
        decimals: token.decimals,
        rawBalance: rawBalance.toString(),
        balanceHuman,
        usdPrice,
        usdValue,
        unpriced: usdPrice === null,
        iconUrl: token.iconUrl,
      }
    })

    tokens.sort((a, b) => {
      if (a.usdValue !== null && b.usdValue !== null) {
        return b.usdValue - a.usdValue
      }
      if (a.usdValue !== null) return -1
      if (b.usdValue !== null) return 1
      return a.symbol.localeCompare(b.symbol)
    })

    const payload: TokenScanResponse = {
      address: checksumAddress,
      tokens,
      scannedAt: new Date().toISOString(),
    }

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to scan Base ERC-20 balances on-chain' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
