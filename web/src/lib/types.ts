import type { Address, Hex } from 'viem'

export type OutputAsset = 'ETH' | 'USDC'
export type DustThreshold = 5 | 25 | 50 | null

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
