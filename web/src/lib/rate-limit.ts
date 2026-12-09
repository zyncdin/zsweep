import type { NextRequest } from 'next/server'

interface RateLimitBucket {
  count: number
  resetAt: number
}

const MAX_BUCKETS = 1024

/**
 * Lightweight, bounded in-memory sliding-window rate limiter per serverless isolate.
 * Provides best-effort protection against abusive burst amplification without requiring
 * external state or databases.
 */
export function createRateLimiter(options: { maxRequests: number; windowMs: number }) {
  const buckets = new Map<string, RateLimitBucket>()

  return function checkRateLimit(request: NextRequest): {
    allowed: boolean
    retryAfterSec: number
  } {
    const now = Date.now()
    const forwardedFor = request.headers.get('x-forwarded-for')
    const clientIp =
      request.headers.get('x-real-ip')?.trim() || forwardedFor?.split(',')[0]?.trim() || 'anonymous'

    if (buckets.size >= MAX_BUCKETS) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
          buckets.delete(key)
        }
      }
      if (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value
        if (oldestKey !== undefined) buckets.delete(oldestKey)
      }
    }

    const existing = buckets.get(clientIp)
    if (!existing || existing.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + options.windowMs })
      return { allowed: true, retryAfterSec: 0 }
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
      return { allowed: false, retryAfterSec }
    }

    existing.count += 1
    return { allowed: true, retryAfterSec: 0 }
  }
}
