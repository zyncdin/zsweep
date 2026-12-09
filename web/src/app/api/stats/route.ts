import { type NextRequest, NextResponse } from 'next/server'
import { formatUnits, parseAbiItem } from 'viem'
import { DUST_SWEEPER_ADDRESS, IS_SWEEPER_DEPLOYED, USDC_ADDRESS, WETH_ADDRESS } from '@/lib/config'
import { basePublicClient } from '@/lib/onchain'
import { fetchDefiLlamaPrices } from '@/lib/prices'
import type { SweepStatsResponse } from '@/lib/types'

export const dynamic = 'force-dynamic'

const SWEPT_EVENT = parseAbiItem(
  'event Swept(address indexed user, address indexed tokenOut, uint256 succeededCount, uint256 skippedCount, uint256 netOut, uint256 feeAmount, bool unwrappedToNative)',
)

const CACHE_TTL_MS = 60_000
// ~24h on Base (2s block time ≈ 43,200 blocks), fetched in safe 9,000-block RPC chunks.
const WINDOW_BLOCKS = 45_000n
const CHUNK_SIZE = 9_000n

interface CachedWindow {
  usdAmounts: number[]
  expiresAt: number
}

let cachedWindow: CachedWindow | null = null

async function getRecentSweepUsdAmounts(): Promise<{ usdAmounts: number[]; complete: boolean }> {
  const now = Date.now()
  if (cachedWindow && cachedWindow.expiresAt > now) {
    return { usdAmounts: cachedWindow.usdAmounts, complete: true }
  }

  const latestBlock = await basePublicClient.getBlockNumber()
  const fromBlock = latestBlock > WINDOW_BLOCKS ? latestBlock - WINDOW_BLOCKS : 0n

  const ranges: Array<{ from: bigint; to: bigint }> = []
  for (let start = fromBlock; start <= latestBlock; start += CHUNK_SIZE) {
    let end = start + CHUNK_SIZE - 1n
    if (end > latestBlock) end = latestBlock
    ranges.push({ from: start, to: end })
  }

  const [prices, logResults] = await Promise.all([
    fetchDefiLlamaPrices([WETH_ADDRESS, USDC_ADDRESS]),
    Promise.allSettled(
      ranges.map((r) =>
        basePublicClient.getLogs({
          address: DUST_SWEEPER_ADDRESS,
          event: SWEPT_EVENT,
          fromBlock: r.from,
          toBlock: r.to,
        }),
      ),
    ),
  ])

  const allSucceeded = logResults.every((outcome) => outcome.status === 'fulfilled')
  const wethPrice = prices.get(WETH_ADDRESS.toLowerCase()) ?? 0
  const usdcPrice = prices.get(USDC_ADDRESS.toLowerCase()) ?? 1

  const usdAmounts: number[] = []
  for (const outcome of logResults) {
    if (outcome.status !== 'fulfilled') continue
    for (const log of outcome.value) {
      if (log.removed) continue
      const tokenOut = log.args.tokenOut?.toLowerCase()
      const netOut = log.args.netOut
      if (!tokenOut || typeof netOut !== 'bigint') continue

      let usd = 0
      if (tokenOut === WETH_ADDRESS.toLowerCase() && wethPrice > 0) {
        usd = Number(formatUnits(netOut, 18)) * wethPrice
      } else if (tokenOut === USDC_ADDRESS.toLowerCase()) {
        usd = Number(formatUnits(netOut, 6)) * usdcPrice
      }
      if (Number.isFinite(usd) && usd > 0) {
        usdAmounts.push(usd)
      }
    }
  }

  if (allSucceeded) {
    cachedWindow = {
      usdAmounts,
      expiresAt: now + CACHE_TTL_MS,
    }
  }
  return { usdAmounts, complete: allSucceeded }
}

export async function GET(request: NextRequest) {
  if (!IS_SWEEPER_DEPLOYED) {
    const empty: SweepStatsResponse = {
      deployed: false,
      todayCount: 0,
      topPct: null,
    }
    return NextResponse.json(empty, {
      headers: { 'Cache-Control': 'public, max-age=60' },
    })
  }

  const rawUsd = Number.parseFloat(request.nextUrl.searchParams.get('netOutUsd') ?? '')
  const targetUsd = Number.isFinite(rawUsd) && rawUsd > 0 ? rawUsd : null

  try {
    const { usdAmounts, complete } = await getRecentSweepUsdAmounts()
    const todayCount = usdAmounts.length

    let topPct: number | null = null
    if (targetUsd !== null && todayCount >= 3) {
      const strictlyHigher = usdAmounts.filter((v) => v > targetUsd).length
      const pct = Math.ceil(((strictlyHigher + 1) / (todayCount + 1)) * 100)
      topPct = Math.min(99, Math.max(1, pct))
    }

    const payload: SweepStatsResponse = {
      deployed: true,
      todayCount,
      topPct,
    }

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': complete ? 'public, max-age=30' : 'no-store' },
    })
  } catch {
    const fallback: SweepStatsResponse = {
      deployed: true,
      todayCount: 0,
      topPct: null,
    }
    return NextResponse.json(fallback, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}
