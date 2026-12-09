import { type NextRequest, NextResponse } from 'next/server'
import { type Address, erc20Abi, formatUnits, getAddress, type Hex, isAddress } from 'viem'
import {
  BPS_DENOMINATOR,
  DEFAULT_SLIPPAGE_BPS,
  DEMO_WALLET,
  DUST_SWEEPER_ADDRESS,
  HIGH_IMPACT_THRESHOLD_PCT,
  IS_SWEEPER_DEPLOYED,
  KYBERSWAP_CLIENT_ID,
  KYBERSWAP_ROUTER_V2,
  MAX_BATCH_TOKENS,
  USDC_ADDRESS,
  WETH_ADDRESS,
} from '@/lib/config'
import { verifyKyberSwapCalldata } from '@/lib/kyber'
import { basePublicClient, getSweeperFeeBps } from '@/lib/onchain'
import { fetchDefiLlamaPrices } from '@/lib/prices'
import { createRateLimiter } from '@/lib/rate-limit'
import type { BatchQuoteResponse, TokenQuoteRequestItem, TokenQuoteResult } from '@/lib/types'

export const dynamic = 'force-dynamic'

const KYBERSWAP_BASE_API = 'https://aggregator-api.kyberswap.com/base/api/v1'
const CONCURRENCY_LIMIT = 4
// Below this independent input value the cross-check is skipped (fixed per-hop costs dominate).
const MIN_CROSS_CHECK_USD = 0.05
const checkQuoteRateLimit = createRateLimiter({ maxRequests: 30, windowMs: 60_000 })

interface QuoteContext {
  /** Independent DeFiLlama USD prices keyed by lowercase address. */
  prices: Map<string, number>
  /** On-chain verified ERC-20 decimals keyed by lowercase address. */
  decimals: Map<string, number>
  tokenOutDecimals: number
}

interface QuoteRequestBody {
  tokens?: TokenQuoteRequestItem[]
  tokenOut?: string
  slippageBps?: number
}

interface KyberRouteSummary {
  tokenIn?: string
  amountIn?: string
  amountInUsd?: string
  tokenOut?: string
  amountOut?: string
  amountOutUsd?: string
  [key: string]: unknown
}

interface KyberRoutesResponse {
  code?: number
  message?: string
  data?: {
    routeSummary?: KyberRouteSummary
    routerAddress?: string
  }
}

interface KyberBuildResponse {
  code?: number
  message?: string
  data?: {
    amountIn?: string
    amountOut?: string
    amountOutUsd?: string
    routerAddress?: string
    data?: string
  }
}

async function fetchJsonWithTimeout<T>(url: string, init: RequestInit, ms = 10_000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    const res = await fetch(url, {
      ...init,
      cache: 'no-store',
      signal: controller.signal,
    })
    const text = await res.text()
    let parsed: T
    try {
      parsed = JSON.parse(text) as T
    } catch {
      throw new Error(`Invalid JSON (HTTP ${res.status})`)
    }
    if (!res.ok) {
      const msg =
        typeof parsed === 'object' && parsed !== null && 'message' in parsed
          ? String((parsed as { message?: unknown }).message ?? `HTTP ${res.status}`)
          : `HTTP ${res.status}`
      throw new Error(msg)
    }
    return parsed
  } finally {
    clearTimeout(timer)
  }
}

async function quoteSingleToken(
  token: TokenQuoteRequestItem,
  tokenOut: Address,
  effectiveSweeper: Address,
  slippageBps: number,
  ctx: QuoteContext,
): Promise<TokenQuoteResult> {
  const tokenIn = getAddress(token.address)

  if (tokenIn.toLowerCase() === tokenOut.toLowerCase()) {
    return {
      tokenIn,
      amountIn: token.amountIn,
      status: 'unquotable',
      amountOut: '0',
      amountInUsd: null,
      amountOutUsd: null,
      priceImpactPct: null,
      routerAddress: null,
      swapData: null,
      reason: 'Already in target asset',
    }
  }

  let amountInBigInt: bigint
  try {
    amountInBigInt = BigInt(token.amountIn)
  } catch {
    return {
      tokenIn,
      amountIn: token.amountIn,
      status: 'error',
      amountOut: '0',
      amountInUsd: null,
      amountOutUsd: null,
      priceImpactPct: null,
      routerAddress: null,
      swapData: null,
      reason: 'Invalid amountIn',
    }
  }

  if (amountInBigInt <= 0n) {
    return {
      tokenIn,
      amountIn: token.amountIn,
      status: 'unquotable',
      amountOut: '0',
      amountInUsd: null,
      amountOutUsd: null,
      priceImpactPct: null,
      routerAddress: null,
      swapData: null,
      reason: 'Zero balance',
    }
  }

  try {
    const routeUrl =
      `${KYBERSWAP_BASE_API}/routes?tokenIn=${encodeURIComponent(tokenIn)}` +
      `&tokenOut=${encodeURIComponent(tokenOut)}` +
      `&amountIn=${encodeURIComponent(amountInBigInt.toString())}`

    const routeResp = await fetchJsonWithTimeout<KyberRoutesResponse>(routeUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-client-id': KYBERSWAP_CLIENT_ID,
      },
    })

    const routeSummary = routeResp.data?.routeSummary
    const routerAddress = routeResp.data?.routerAddress

    if (routeResp.code !== 0 || !routeSummary || !routerAddress) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'unquotable',
        amountOut: '0',
        amountInUsd: null,
        amountOutUsd: null,
        priceImpactPct: null,
        routerAddress: null,
        swapData: null,
        reason: routeResp.message || 'No liquidity route found',
      }
    }

    if (routerAddress.toLowerCase() !== KYBERSWAP_ROUTER_V2.toLowerCase()) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'error',
        amountOut: '0',
        amountInUsd: null,
        amountOutUsd: null,
        priceImpactPct: null,
        routerAddress: isAddress(routerAddress) ? getAddress(routerAddress) : null,
        swapData: null,
        reason: 'Router mismatch with on-chain whitelist',
      }
    }

    const parsedInUsd = Number.parseFloat(routeSummary.amountInUsd ?? '')
    const parsedOutUsd = Number.parseFloat(routeSummary.amountOutUsd ?? '')
    const amountInUsd = Number.isFinite(parsedInUsd) && parsedInUsd > 0 ? parsedInUsd : null
    const amountOutUsd = Number.isFinite(parsedOutUsd) && parsedOutUsd >= 0 ? parsedOutUsd : null

    let priceImpactPct: number | null = null
    if (amountInUsd !== null && amountOutUsd !== null && amountInUsd > 0) {
      priceImpactPct = Math.max(0, ((amountInUsd - amountOutUsd) / amountInUsd) * 100)
    }

    if (priceImpactPct !== null && priceImpactPct > HIGH_IMPACT_THRESHOLD_PCT) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'high_impact',
        amountOut: routeSummary.amountOut ?? '0',
        amountInUsd,
        amountOutUsd,
        priceImpactPct: Number(priceImpactPct.toFixed(2)),
        routerAddress: KYBERSWAP_ROUTER_V2,
        swapData: null,
        reason: `Price impact ${priceImpactPct.toFixed(1)}% exceeds ${HIGH_IMPACT_THRESHOLD_PCT}% safety cap`,
      }
    }

    const deadline = Math.floor(Date.now() / 1000) + 1200
    const buildResp = await fetchJsonWithTimeout<KyberBuildResponse>(
      `${KYBERSWAP_BASE_API}/route/build`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-client-id': KYBERSWAP_CLIENT_ID,
        },
        body: JSON.stringify({
          routeSummary,
          sender: effectiveSweeper,
          recipient: effectiveSweeper,
          slippageTolerance: slippageBps,
          deadline,
          enableGasEstimation: false,
        }),
      },
    )

    const built = buildResp.data
    if (
      buildResp.code !== 0 ||
      !built ||
      !built.data ||
      !built.data.startsWith('0x') ||
      !built.routerAddress
    ) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'unquotable',
        amountOut: '0',
        amountInUsd,
        amountOutUsd,
        priceImpactPct: priceImpactPct !== null ? Number(priceImpactPct.toFixed(2)) : null,
        routerAddress: null,
        swapData: null,
        reason: buildResp.message || 'Failed to encode swap route',
      }
    }

    if (built.routerAddress.toLowerCase() !== KYBERSWAP_ROUTER_V2.toLowerCase()) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'error',
        amountOut: '0',
        amountInUsd,
        amountOutUsd,
        priceImpactPct: priceImpactPct !== null ? Number(priceImpactPct.toFixed(2)) : null,
        routerAddress: null,
        swapData: null,
        reason: 'Built router mismatch with whitelist',
      }
    }

    const finalAmountOut = built.amountOut || routeSummary.amountOut || '0'
    if (BigInt(finalAmountOut) <= 0n) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'unquotable',
        amountOut: '0',
        amountInUsd,
        amountOutUsd,
        priceImpactPct: priceImpactPct !== null ? Number(priceImpactPct.toFixed(2)) : null,
        routerAddress: KYBERSWAP_ROUTER_V2,
        swapData: null,
        reason: 'Zero output amount',
      }
    }

    const builtOutUsd = Number.parseFloat(built.amountOutUsd ?? '')
    const finalOutUsd =
      Number.isFinite(builtOutUsd) && builtOutUsd >= 0 ? builtOutUsd : amountOutUsd

    // Cross-check the route against independent DeFiLlama prices and on-chain verified decimals
    // so a compromised aggregator API or manipulated client decimals cannot slip through silently.
    const priceIn = ctx.prices.get(tokenIn.toLowerCase())
    const priceOut = ctx.prices.get(tokenOut.toLowerCase())
    const decimalsIn = ctx.decimals.get(tokenIn.toLowerCase())
    let priceCrossChecked = false
    if (
      priceIn !== undefined &&
      priceOut !== undefined &&
      typeof decimalsIn === 'number' &&
      Number.isInteger(decimalsIn) &&
      decimalsIn >= 0 &&
      decimalsIn <= 36
    ) {
      const independentInUsd = Number(formatUnits(amountInBigInt, decimalsIn)) * priceIn
      const independentOutUsd =
        Number(formatUnits(BigInt(finalAmountOut), ctx.tokenOutDecimals)) * priceOut
      if (independentInUsd >= MIN_CROSS_CHECK_USD) {
        const lossPct = ((independentInUsd - independentOutUsd) / independentInUsd) * 100
        if (lossPct > HIGH_IMPACT_THRESHOLD_PCT) {
          return {
            tokenIn,
            amountIn: amountInBigInt.toString(),
            status: 'high_impact',
            amountOut: finalAmountOut,
            amountInUsd: independentInUsd,
            amountOutUsd: independentOutUsd,
            priceImpactPct: Number(lossPct.toFixed(2)),
            routerAddress: KYBERSWAP_ROUTER_V2,
            swapData: null,
            priceCrossChecked: true,
            reason: `Route returns ${lossPct.toFixed(1)}% less than independent market price`,
          }
        }
      }
      priceCrossChecked = true
    }

    // Per-order floor enforced on-chain: the swap is rolled back and refunded if it delivers less.
    const minAmountOut =
      (BigInt(finalAmountOut) * BigInt(BPS_DENOMINATOR - slippageBps)) / BigInt(BPS_DENOMINATOR)

    // Never forward router calldata we have not verified: it must swap exactly this token/amount into
    // tokenOut, deliver to the sweeper, enforce slippage, and carry no extra fee receivers or permits.
    const calldataError = verifyKyberSwapCalldata(built.data as Hex, {
      tokenIn,
      tokenOut,
      amountIn: amountInBigInt,
      recipient: effectiveSweeper,
      minAmountOut,
    })
    if (calldataError) {
      return {
        tokenIn,
        amountIn: amountInBigInt.toString(),
        status: 'error',
        amountOut: '0',
        amountInUsd,
        amountOutUsd,
        priceImpactPct: priceImpactPct !== null ? Number(priceImpactPct.toFixed(2)) : null,
        routerAddress: KYBERSWAP_ROUTER_V2,
        swapData: null,
        priceCrossChecked,
        reason: calldataError,
      }
    }

    return {
      tokenIn,
      amountIn: amountInBigInt.toString(),
      status: 'ok',
      amountOut: finalAmountOut,
      amountInUsd,
      amountOutUsd: finalOutUsd,
      priceImpactPct: priceImpactPct !== null ? Number(priceImpactPct.toFixed(2)) : null,
      routerAddress: KYBERSWAP_ROUTER_V2,
      swapData: built.data as Hex,
      minAmountOut: minAmountOut.toString(),
      priceCrossChecked,
      reason: null,
    }
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'AbortError'
        ? 'KyberSwap request timed out'
        : err instanceof Error
          ? err.message
          : 'Route lookup failed'
    return {
      tokenIn,
      amountIn: amountInBigInt.toString(),
      status: 'unquotable',
      amountOut: '0',
      amountInUsd: null,
      amountOutUsd: null,
      priceImpactPct: null,
      routerAddress: null,
      swapData: null,
      reason,
    }
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let nextIndex = 0

  async function run() {
    while (nextIndex < items.length) {
      const idx = nextIndex++
      results[idx] = await worker(items[idx])
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => run())
  await Promise.all(workers)
  return results
}

async function fetchOnchainDecimals(addresses: Address[]): Promise<Map<string, number>> {
  const decimalsMap = new Map<string, number>()
  if (addresses.length === 0) return decimalsMap
  try {
    const results = await basePublicClient.multicall({
      allowFailure: true,
      contracts: addresses.map((address) => ({
        address,
        abi: erc20Abi,
        functionName: 'decimals' as const,
      })),
    })
    for (let i = 0; i < results.length; i++) {
      const item = results[i]
      if (item.status === 'success' && typeof item.result === 'number') {
        if (Number.isInteger(item.result) && item.result >= 0 && item.result <= 36) {
          decimalsMap.set(addresses[i].toLowerCase(), item.result)
        }
      }
    }
  } catch {
    // If on-chain decimals lookup fails, quotes will explicitly report priceCrossChecked: false.
  }
  return decimalsMap
}

export async function POST(request: NextRequest) {
  const limit = checkQuoteRateLimit(request)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many quote requests. Please wait a moment and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfterSec),
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  let body: QuoteRequestBody
  try {
    body = (await request.json()) as QuoteRequestBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
  }

  const rawTokens = Array.isArray(body.tokens) ? body.tokens : []
  if (rawTokens.length === 0) {
    return NextResponse.json({ error: 'Select at least one token to quote' }, { status: 400 })
  }
  if (rawTokens.length > MAX_BATCH_TOKENS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_BATCH_TOKENS} tokens per sweep batch` },
      { status: 400 },
    )
  }

  const seenTokens = new Set<string>()
  const tokens: TokenQuoteRequestItem[] = []
  for (const item of rawTokens) {
    if (!item?.address || !isAddress(item.address)) {
      return NextResponse.json(
        { error: `Invalid token address: ${String(item?.address ?? '')}` },
        { status: 400 },
      )
    }
    const checksummed = getAddress(item.address)
    const key = checksummed.toLowerCase()
    if (seenTokens.has(key)) continue
    seenTokens.add(key)
    tokens.push({ ...item, address: checksummed })
  }

  if (!body.tokenOut || !isAddress(body.tokenOut)) {
    return NextResponse.json({ error: 'Invalid tokenOut address' }, { status: 400 })
  }
  const tokenOut = getAddress(body.tokenOut)
  const isUsdc = tokenOut.toLowerCase() === USDC_ADDRESS.toLowerCase()
  const isWeth = tokenOut.toLowerCase() === WETH_ADDRESS.toLowerCase()
  if (!isUsdc && !isWeth) {
    return NextResponse.json(
      { error: 'Unsupported output asset; only Base USDC and WETH are supported' },
      { status: 400 },
    )
  }
  const tokenOutDecimals = isUsdc ? 6 : 18

  const slippageBps = Math.min(
    1000,
    Math.max(
      10,
      Math.round(Number(body.slippageBps ?? DEFAULT_SLIPPAGE_BPS) || DEFAULT_SLIPPAGE_BPS),
    ),
  )

  // Always pin sender/recipient server-side to the deployed DustSweeper (or preview address before deploy).
  const effectiveSweeper: Address = IS_SWEEPER_DEPLOYED ? DUST_SWEEPER_ADDRESS : DEMO_WALLET

  const tokenAddresses = tokens.map((t) => t.address)
  const [prices, decimals, feeBps] = await Promise.all([
    fetchDefiLlamaPrices([...tokenAddresses, tokenOut]),
    fetchOnchainDecimals(tokenAddresses),
    getSweeperFeeBps(),
  ])

  const quotes = await mapWithConcurrency(tokens, CONCURRENCY_LIMIT, (t) =>
    quoteSingleToken(t, tokenOut, effectiveSweeper, slippageBps, {
      prices,
      decimals,
      tokenOutDecimals,
    }),
  )

  let grossOut = 0n
  let grossOutUsd = 0
  let quotableCount = 0

  for (const q of quotes) {
    if (q.status === 'ok' && q.swapData) {
      grossOut += BigInt(q.amountOut)
      grossOutUsd += q.amountOutUsd ?? 0
      quotableCount += 1
    }
  }

  const feeAmount = (grossOut * BigInt(feeBps)) / BigInt(BPS_DENOMINATOR)
  const netOut = grossOut - feeAmount
  const minTotalOut = (netOut * BigInt(BPS_DENOMINATOR - slippageBps)) / BigInt(BPS_DENOMINATOR)

  const feeAmountUsd = grossOutUsd * (feeBps / BPS_DENOMINATOR)
  const netOutUsd = Math.max(0, grossOutUsd - feeAmountUsd)

  const payload: BatchQuoteResponse = {
    tokenOut,
    tokenOutDecimals,
    slippageBps,
    feeBps,
    quotes,
    quotableCount,
    grossOut: grossOut.toString(),
    grossOutUsd: Number(grossOutUsd.toFixed(4)),
    feeAmount: feeAmount.toString(),
    feeAmountUsd: Number(feeAmountUsd.toFixed(4)),
    netOut: netOut.toString(),
    netOutUsd: Number(netOutUsd.toFixed(4)),
    minTotalOut: minTotalOut.toString(),
    quotedAt: new Date().toISOString(),
  }

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}
