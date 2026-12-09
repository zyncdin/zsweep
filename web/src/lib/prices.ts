import type { Address } from 'viem'

interface LlamaPriceResponse {
  coins?: Record<string, { price?: number } | undefined>
}

const DEFILLAMA_CHUNK_SIZE = 80

/**
 * Fetches current USD prices for Base tokens from DeFiLlama (no API key).
 * Returns a map keyed by lowercase address; unpriced or failed tokens are simply absent.
 */
export async function fetchDefiLlamaPrices(addresses: Address[]): Promise<Map<string, number>> {
  const prices = new Map<string, number>()
  const unique = Array.from(new Set(addresses.map((addr) => addr.toLowerCase())))
  if (unique.length === 0) return prices

  const chunks: string[][] = []
  for (let i = 0; i < unique.length; i += DEFILLAMA_CHUNK_SIZE) {
    chunks.push(unique.slice(i, i + DEFILLAMA_CHUNK_SIZE))
  }

  const settled = await Promise.allSettled(
    chunks.map(async (chunk) => {
      const coinsParam = chunk.map((addr) => `base:${addr}`).join(',')
      const res = await fetch(`https://coins.llama.fi/prices/current/${coinsParam}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8_000),
        cache: 'no-store',
      })
      if (!res.ok) return {} as Record<string, { price?: number }>
      const json = (await res.json()) as LlamaPriceResponse
      return json.coins ?? {}
    }),
  )

  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue
    for (const [coinKey, data] of Object.entries(outcome.value)) {
      const price = data?.price
      if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
        prices.set(coinKey.replace(/^base:/i, '').toLowerCase(), price)
      }
    }
  }

  return prices
}
