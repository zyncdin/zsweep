'use client'

import { getLocaleDirection, negotiateHostLocale } from '@zyncdin/i18n'
import type { SurfaceId } from '@zyncdin/ports/surface'
import { BASE_APP_CLIENT_FID, BaseAppProvider, useBaseApp } from '@zyncdin/surface-base-app'
import { FarcasterMiniAppProvider, useFarcasterMiniApp } from '@zyncdin/surface-farcaster'
import { detectSurface, SurfaceProvider } from '@zyncdin/surfaces'
import { ZyncdinUIProvider } from '@zyncdin/ui'
import { EvmWalletProvider } from '@zyncdin/web3-evm'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { wagmiConfig } from '@/lib/wagmi'

const SUPPORTED_LOCALES = ['en', 'fa'] as const
const DEFAULT_LOCALE = 'en'

function readBrowserSearchParams(): Record<string, string> {
  if (typeof window === 'undefined' || window.location.search.length <= 1) {
    return {}
  }
  const params: Record<string, string> = {}
  for (const [key, value] of new URLSearchParams(window.location.search).entries()) {
    params[key] = value
  }
  return params
}

function SurfaceAndLocaleBridge({
  locale,
  onLocaleResolved,
  children,
}: {
  locale: string
  onLocaleResolved: (nextLocale: string) => void
  children: ReactNode
}) {
  const baseApp = useBaseApp()
  const farcaster = useFarcasterMiniApp()

  useEffect(() => {
    if (typeof window === 'undefined') return
    const searchParams = readBrowserSearchParams()
    const farcasterLocation = farcaster.context?.user?.location as
      | { locale?: string | undefined }
      | undefined
    const nextLocale = negotiateHostLocale({
      urlLocale: searchParams.locale ?? searchParams.lang ?? null,
      farcasterLocale: farcasterLocation?.locale ?? null,
      browserLocales: typeof navigator !== 'undefined' ? navigator.languages : null,
      supportedLocales: SUPPORTED_LOCALES,
      defaultLocale: DEFAULT_LOCALE,
    })
    if (nextLocale !== locale) {
      onLocaleResolved(nextLocale)
    }
    document.documentElement.lang = nextLocale
    document.documentElement.dir = getLocaleDirection(nextLocale)
  }, [farcaster.context, locale, onLocaleResolved])

  const resolvedSurface: SurfaceId = useMemo(() => {
    const searchParams = readBrowserSearchParams()
    const clientFid = farcaster.context?.client?.clientFid
    return detectSurface({
      ...(typeof navigator !== 'undefined' ? { userAgent: navigator.userAgent } : {}),
      searchParams,
      hasFarcasterSdk: farcaster.isMiniApp,
      ...(typeof clientFid === 'number'
        ? { clientFid }
        : baseApp.isBaseApp
          ? { clientFid: BASE_APP_CLIENT_FID }
          : {}),
    })
  }, [baseApp.isBaseApp, farcaster.context?.client?.clientFid, farcaster.isMiniApp])

  const runtimeOverrides = useMemo(
    () => ({
      'host.shareCast': farcaster.isMiniApp,
      'host.safeArea': farcaster.isMiniApp || baseApp.isBaseApp,
    }),
    [baseApp.isBaseApp, farcaster.isMiniApp],
  )

  return (
    <SurfaceProvider
      surface={resolvedSurface}
      ready={farcaster.ready && baseApp.ready}
      runtimeOverrides={runtimeOverrides}
    >
      <EvmWalletProvider config={wagmiConfig}>{children}</EvmWalletProvider>
    </SurfaceProvider>
  )
}

export function Providers({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<string>(DEFAULT_LOCALE)

  return (
    <ZyncdinUIProvider locale={locale}>
      <BaseAppProvider>
        <FarcasterMiniAppProvider>
          <SurfaceAndLocaleBridge locale={locale} onLocaleResolved={setLocale}>
            {children}
          </SurfaceAndLocaleBridge>
        </FarcasterMiniAppProvider>
      </BaseAppProvider>
    </ZyncdinUIProvider>
  )
}
