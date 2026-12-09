import { createPublicClient, http } from 'viem'
import { base } from 'viem/chains'
import { DUST_SWEEPER_ABI } from './abi'
import { BASE_RPC_URL, DUST_SWEEPER_ADDRESS, FEE_BPS, IS_SWEEPER_DEPLOYED } from './config'

export const basePublicClient = createPublicClient({
  chain: base,
  transport: http(BASE_RPC_URL),
})

const FEE_CACHE_TTL_MS = 60 * 60 * 1000
let cachedFee: { bps: number; expiresAt: number } | null = null

/**
 * Protocol fee as configured in the deployed DustSweeper (immutable `FEE_BPS`).
 * Falls back to the configured default before deployment or if the RPC read fails; an underestimate
 * can only make `minTotalOut` stricter (the sweep reverts), never cost the user funds.
 */
export async function getSweeperFeeBps(): Promise<number> {
  if (!IS_SWEEPER_DEPLOYED) return FEE_BPS
  const now = Date.now()
  if (cachedFee && cachedFee.expiresAt > now) return cachedFee.bps
  try {
    const bps = await basePublicClient.readContract({
      address: DUST_SWEEPER_ADDRESS,
      abi: DUST_SWEEPER_ABI,
      functionName: 'FEE_BPS',
    })
    cachedFee = { bps: Number(bps), expiresAt: now + FEE_CACHE_TTL_MS }
    return cachedFee.bps
  } catch {
    return FEE_BPS
  }
}
