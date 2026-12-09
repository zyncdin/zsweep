'use client'

import { Button, SafeArea } from '@zyncdin/ui'
import { X } from 'lucide-react'
import { useEffect } from 'react'
import { SafetyPanel } from './SafetyPanel'

export function SafetySheet({
  open,
  isMiniApp,
  feeBps,
  onClose,
}: {
  open: boolean
  isMiniApp: boolean
  feeBps?: number
  onClose: () => void
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close safety details"
        onClick={onClose}
        className="vault-sheet-scrim absolute inset-0 cursor-default bg-background/75 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Contract safety guarantees"
        className="vault-sheet-up relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border-strong bg-popover shadow-overlay sm:max-w-md sm:rounded-2xl"
      >
        <div className="absolute top-3.5 right-3.5 z-20">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            isIconOnly
            aria-label="Close"
            onPress={onClose}
            className="w-8 text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="overflow-y-auto overscroll-contain">
          <SafetyPanel isMiniApp={isMiniApp} feeBps={feeBps} embedded />
        </div>

        <SafeArea edges={['bottom']}>
          <div className="h-2 sm:hidden" />
        </SafeArea>
      </div>
    </div>
  )
}
