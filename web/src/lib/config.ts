import { type Address, isAddress } from 'viem'

export const BASE_CHAIN_ID = 8453 as const

export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as Address
export const KYBERSWAP_ROUTER_V2 = '0x6131B5fae19EA4f9D964eAc0408E4408b66337b5' as Address
export const PERMIT2_ADDRESS = '0x000000000022D473030F116dDEE9F6B43aC78BA3' as Address
export const WETH_ADDRESS = '0x4200000000000000000000000000000000000006' as Address
export const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as Address

export const DEMO_WALLET = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' as Address

export const FEE_BPS = 150 // 1.50% immutable protocol fee
export const BPS_DENOMINATOR = 10_000
export const MAX_BATCH_TOKENS = 15
export const DEFAULT_SLIPPAGE_BPS = 100 // 1.00%
export const HIGH_IMPACT_THRESHOLD_PCT = 25

export const KYBERSWAP_CLIENT_ID = 'zsweep'

const rawSweeperAddress = process.env.NEXT_PUBLIC_SWEEPER_ADDRESS?.trim() ?? ''

export const DUST_SWEEPER_ADDRESS: Address = isAddress(rawSweeperAddress)
  ? (rawSweeperAddress as Address)
  : ZERO_ADDRESS

export const IS_SWEEPER_DEPLOYED = DUST_SWEEPER_ADDRESS.toLowerCase() !== ZERO_ADDRESS.toLowerCase()

export const BASE_RPC_URL =
  process.env.NEXT_PUBLIC_BASE_RPC_URL?.trim() || 'https://mainnet.base.org'

export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://zsweep.zyncdin.com'
).replace(/\/+$/, '')

export const ZLIMIT_DEFAULT_URL = 'https://zlimit.zyncdin.com'

const rawZLimitUrl = process.env.NEXT_PUBLIC_V4_LIMIT_HOOK_URL?.trim()
export const V4_LIMIT_HOOK_URL =
  rawZLimitUrl === 'off' || rawZLimitUrl === 'false'
    ? ''
    : (rawZLimitUrl || ZLIMIT_DEFAULT_URL).replace(/\/+$/, '')

export const ZLIMIT_URL = V4_LIMIT_HOOK_URL

export const DEFAULT_DUST_THRESHOLD = 10 as const

export function getOutputTokenMeta(asset: 'ETH' | 'USDC') {
  if (asset === 'ETH') {
    return {
      symbol: 'ETH' as const,
      tokenOutAddress: WETH_ADDRESS,
      decimals: 18,
      unwrapToNative: true,
    }
  }
  return {
    symbol: 'USDC' as const,
    tokenOutAddress: USDC_ADDRESS,
    decimals: 6,
    unwrapToNative: false,
  }
}
