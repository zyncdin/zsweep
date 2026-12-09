'use client'

import { useEffect, useRef, useState } from 'react'

export function useCountUp(target: number, durationMs = 1100): number {
  const [value, setValue] = useState(target)
  const prevTargetRef = useRef<number | null>(null)

  useEffect(() => {
    if (!Number.isFinite(target)) {
      setValue(0)
      return
    }

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion || durationMs <= 0) {
      setValue(target)
      prevTargetRef.current = target
      return
    }

    const from = prevTargetRef.current ?? 0
    prevTargetRef.current = target

    if (Math.abs(target - from) < 1e-12) {
      setValue(target)
      return
    }

    let rafId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs)
      if (progress >= 1) {
        setValue(target)
        return
      }
      const eased = 1 - 2 ** (-10 * progress)
      setValue(from + (target - from) * eased)
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target, durationMs])

  return value
}
