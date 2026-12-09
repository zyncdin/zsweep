import type { Address, Hex } from 'viem'

export type OutputAsset = 'ETH' | 'USDC'
export type DustThreshold = 5 | 10 | 25 | 50 | null

export interface SweepReceiptSummary {
  count: number
  skippedCount: number
  failedRefundCount: number
  amountLabel: string
  amountRaw: number
  usdLabel: string
  usdValue: number
  asset: OutputAsset
  durationSec: number
  txHash: `0x${string}` | null
  tokenSymbols: string[]
  tokenIcons: Array<{ symbol: string; iconUrl: string | null }>
}

export interface SweepStatsResponse {
  deployed: boolean
  todayCount: number
  topPct: number | null
}

export interface TokenBalance {
  address: Address
  symbol: string
  name: string
  decimals: number
  rawBalance: string
  balanceHuman: string
  usdPrice: number | null
  usdValue: number | null
  unpriced: boolean
  iconUrl: string | null
}

export interface TokenScanResponse {
  address: Address
  tokens: TokenBalance[]
  scannedAt: string
}

export interface TokenQuoteRequestItem {
  address: Address
  amountIn: string
  symbol?: string
  decimals?: number
}

export interface TokenQuoteResult {
  tokenIn: Address
  amountIn: string
  status: 'ok' | 'high_impact' | 'unquotable' | 'error'
  amountOut: string
  amountInUsd: number | null
  amountOutUsd: number | null
  priceImpactPct: number | null
  routerAddress: Address | null
  swapData: Hex | null
  /** Per-order minimum output enforced on-chain by DustSweeper; set only when `status === 'ok'`. */
  minAmountOut?: string
  /** True only when an independent DeFiLlama price cross-check validated this route. */
  priceCrossChecked?: boolean
  reason: string | null
}

export interface BatchQuoteResponse {
  tokenOut: Address
  tokenOutDecimals: number
  slippageBps: number
  feeBps: number
  quotes: TokenQuoteResult[]
  quotableCount: number
  grossOut: string
  grossOutUsd: number
  feeAmount: string
  feeAmountUsd: number
  netOut: string
  netOutUsd: number
  minTotalOut: string
  quotedAt: string
}
