'use client'

import { useFarcasterMiniApp } from '@zyncdin/surface-farcaster'
import { useHasCapability } from '@zyncdin/surfaces'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  type Address,
  BaseError,
  decodeEventLog,
  encodeFunctionData,
  formatUnits,
  getAddress,
  isAddress,
} from 'viem'
import {
  useCallsStatus,
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useSendCalls,
  useSwitchChain,
} from 'wagmi'
import { base } from 'wagmi/chains'
import { DUST_SWEEPER_ABI, ERC20_ABI } from '@/lib/abi'
import {
  DEFAULT_DUST_THRESHOLD,
  DEFAULT_SLIPPAGE_BPS,
  DEMO_WALLET,
  DUST_SWEEPER_ADDRESS,
  getOutputTokenMeta,
  IS_SWEEPER_DEPLOYED,
  MAX_BATCH_TOKENS,
} from '@/lib/config'
import { composeSweepCast, promptAddMiniApp, triggerHaptic } from '@/lib/farcaster'
import { formatUsd, formatWeiAmount } from '@/lib/format'
import type {
  BatchQuoteResponse,
  DustThreshold,
  OutputAsset,
  SweepReceiptSummary,
  SweepStatsResponse,
  TokenBalance,
  TokenQuoteResult,
  TokenScanResponse,
} from '@/lib/types'
import { BrowserLanding } from './BrowserLanding'
import { CleanScreen } from './CleanScreen'
import { DustSummary } from './DustSummary'
import { ScanScreen } from './ScanScreen'
import { SettingsSheet } from './SettingsSheet'
import { SweepProgress } from './SweepProgress'
import { SweepResult } from './SweepResult'
import { TokenSheet } from './TokenSheet'

type AppScreen = 'scanning' | 'found' | 'clean' | 'sweeping' | 'success'

interface PendingSweepSnapshot {
  count: number
  amountLabel: string
  amountRaw: number
  usdLabel: string
  usdValue: number
  asset: OutputAsset
  tokenOutDecimals: number
  tokenSymbols: string[]
  tokenIcons: Array<{ symbol: string; iconUrl: string | null }>
}

function extractWalletError(err: unknown): string {
  if (err instanceof BaseError) {
    const rejected = err.walk(
      (e) =>
        (e as { name?: string; code?: number })?.name === 'UserRejectedRequestError' ||
        (e as { code?: number })?.code === 4001,
    )
    if (rejected) {
      return 'Cancelled. Nothing moved.'
    }
    return err.shortMessage || 'Failed. Nothing moved. Retry?'
  }
  if (err instanceof Error) {
    const lower = err.message.toLowerCase()
    if (lower.includes('user rejected') || lower.includes('user denied')) {
      return 'Cancelled. Nothing moved.'
    }
    return err.message.slice(0, 100)
  }
  return 'Failed. Nothing moved. Retry?'
}

function isTokenWithinThreshold(token: TokenBalance, threshold: DustThreshold): boolean {
  if (threshold === null) return true
  if (token.usdValue === null) return true
  return token.usdValue <= threshold
}

function pickInitialCandidates(
  allTokens: TokenBalance[],
  targetAssetAddress: Address,
  threshold: DustThreshold,
): TokenBalance[] {
  const nonTarget = allTokens.filter(
    (t) => t.address.toLowerCase() !== targetAssetAddress.toLowerCase(),
  )
  const pricedDust = nonTarget.filter(
    (t) =>
      t.usdValue !== null && t.usdValue > 0.01 && (threshold === null || t.usdValue <= threshold),
  )
  if (pricedDust.length > 0) {
    return pricedDust.slice(0, MAX_BATCH_TOKENS)
  }
  const fallback = nonTarget.filter((t) => isTokenWithinThreshold(t, threshold))
  return fallback.slice(0, MAX_BATCH_TOKENS)
}

export function SweeperApp() {
  const farcaster = useFarcasterMiniApp()
  const { address: connectedAddress, isConnected, chainId } = useConnection()
  const connectors = useConnectors()
  const { mutate: connect, isPending: isConnecting } = useConnect()
  const { mutate: disconnect } = useDisconnect()
  const { mutate: switchChain, isPending: isSwitching } = useSwitchChain()

  const canUseEvmWallet = useHasCapability('wallet.evm')
  const canShareCast = useHasCapability('host.shareCast')
  const prefersHostConnector = useHasCapability('host.readySignal')

  const [inspectedAddress, setInspectedAddress] = useState<Address | null>(null)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [addedMiniApp, setAddedMiniApp] = useState(false)

  const [screen, setScreen] = useState<AppScreen>('scanning')
  const [showEditSheet, setShowEditSheet] = useState(false)
  const [showSettingsSheet, setShowSettingsSheet] = useState(false)

  const [tokens, setTokens] = useState<TokenBalance[]>([])
  const [isScanning, setIsScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)

  const [threshold, setThreshold] = useState<DustThreshold>(DEFAULT_DUST_THRESHOLD)
  const [outputAsset, setOutputAsset] = useState<OutputAsset>('ETH')
  const [slippageBps, setSlippageBps] = useState<number>(DEFAULT_SLIPPAGE_BPS)
  const [selectedAddresses, setSelectedAddresses] = useState<string[]>([])

  const [batchQuote, setBatchQuote] = useState<BatchQuoteResponse | null>(null)
  const [skippedQuotes, setSkippedQuotes] = useState<Map<string, TokenQuoteResult>>(() => new Map())
  const [isQuoting, setIsQuoting] = useState(false)
  const [quoteError, setQuoteError] = useState<string | null>(null)

  const [txError, setTxError] = useState<string | null>(null)
  const [awaitingSignature, setAwaitingSignature] = useState(false)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [lastSweepSummary, setLastSweepSummary] = useState<SweepReceiptSummary | null>(null)
  const [sweepStats, setSweepStats] = useState<SweepStatsResponse | null>(null)

  const autoConnectTriedRef = useRef(false)
  const autoSwitchTriedRef = useRef(false)
  const skipNextQuoteKeyRef = useRef<string | null>(null)
  const scanAbortRef = useRef<AbortController | null>(null)
  const sweepStartedAtRef = useRef<number>(0)
  const pendingSweepRef = useRef<PendingSweepSnapshot | null>(null)

  const { mutateAsync: sendCallsAsync, reset: resetSendCalls } = useSendCalls()

  const { data: callsStatus } = useCallsStatus({
    id: batchId ?? '',
    query: {
      enabled: Boolean(batchId),
      refetchInterval: (query) =>
        query.state.data?.status === 'pending' || !query.state.data ? 1500 : false,
    },
  })

  const outputMeta = useMemo(() => getOutputTokenMeta(outputAsset), [outputAsset])

  const activeAddress: Address | null = inspectedAddress ?? connectedAddress ?? null
  const isReadOnlyInspect =
    inspectedAddress !== null &&
    (!connectedAddress || inspectedAddress.toLowerCase() !== connectedAddress.toLowerCase())

  const isWrongChain = isConnected && chainId !== base.id
  const isAddedMiniApp = addedMiniApp || Boolean(farcaster.context?.client?.added)

  // Clear preview state if the user connects the same address they were inspecting.
  useEffect(() => {
    if (connectedAddress && inspectedAddress?.toLowerCase() === connectedAddress.toLowerCase()) {
      setInspectedAddress(null)
    }
  }, [connectedAddress, inspectedAddress])

  // Zero-step start inside Farcaster: auto-connect the host wallet without asking.
  useEffect(() => {
    if (
      !farcaster.ready ||
      !farcaster.isMiniApp ||
      !canUseEvmWallet ||
      isConnected ||
      isConnecting ||
      inspectedAddress !== null ||
      autoConnectTriedRef.current
    ) {
      return
    }

    const fcConnector =
      connectors.find((c) => c.id.toLowerCase().includes('farcaster')) ?? connectors[0]
    if (!fcConnector) return

    autoConnectTriedRef.current = true
    connect(
      { connector: fcConnector, chainId: base.id },
      {
        onError: () => {
          // Graceful degradation: user can tap Connect manually if host denied auto-connect.
        },
      },
    )
  }, [
    canUseEvmWallet,
    connect,
    connectors,
    farcaster.isMiniApp,
    farcaster.ready,
    inspectedAddress,
    isConnected,
    isConnecting,
  ])

  // Auto-switch to Base inside Farcaster when connected on another chain.
  useEffect(() => {
    if (!farcaster.isMiniApp || !isWrongChain || isSwitching || autoSwitchTriedRef.current) {
      return
    }
    autoSwitchTriedRef.current = true
    switchChain({ chainId: base.id })
  }, [farcaster.isMiniApp, isSwitching, isWrongChain, switchChain])

  const scanWallet = useCallback(
    async (target: Address, assetForScan: OutputAsset, slippageForScan: number) => {
      scanAbortRef.current?.abort()
      const controller = new AbortController()
      scanAbortRef.current = controller

      setScreen('scanning')
      setIsScanning(true)
      setScanError(null)
      setBatchQuote(null)
      setSkippedQuotes(new Map())
      setQuoteError(null)
      setSelectedAddresses([])
      setTxError(null)
      setBatchId(null)
      setShowEditSheet(false)

      const scanThreshold: DustThreshold = DEFAULT_DUST_THRESHOLD
      setThreshold(scanThreshold)

      try {
        const res = await fetch(`/api/tokens?address=${encodeURIComponent(target)}`, {
          cache: 'no-store',
          signal: controller.signal,
        })
        const data = (await res.json()) as TokenScanResponse & { error?: string }
        if (!res.ok) {
          throw new Error(data.error || `Scan failed (${res.status})`)
        }
        if (controller.signal.aborted) return

        setTokens(data.tokens)

        const meta = getOutputTokenMeta(assetForScan)
        const candidates = pickInitialCandidates(data.tokens, meta.tokenOutAddress, scanThreshold)

        if (candidates.length === 0) {
          setScreen('clean')
          return
        }

        // Pre-quote initial dust candidates right inside the scan step so the user lands on a true 1-tap screen.
        try {
          const quoteRes = await fetch('/api/quote', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              tokens: candidates.map((t) => ({
                address: t.address,
                amountIn: t.rawBalance,
                symbol: t.symbol,
                decimals: t.decimals,
              })),
              tokenOut: meta.tokenOutAddress,
              sweeperAddress: DUST_SWEEPER_ADDRESS,
              slippageBps: slippageForScan,
            }),
          })

          if (controller.signal.aborted) return

          if (quoteRes.ok) {
            const quoteData = (await quoteRes.json()) as BatchQuoteResponse
            if (controller.signal.aborted) return

            const nextSkipped = new Map<string, TokenQuoteResult>()
            const routableAddrs: string[] = []
            for (const q of quoteData.quotes) {
              if (q.status === 'ok' && q.swapData) {
                routableAddrs.push(q.tokenIn.toLowerCase())
              } else {
                nextSkipped.set(q.tokenIn.toLowerCase(), q)
              }
            }

            setSkippedQuotes(nextSkipped)
            setBatchQuote(quoteData)
            setSelectedAddresses(routableAddrs)

            const dedupKey = `${routableAddrs.join(',')}|${meta.tokenOutAddress.toLowerCase()}|${slippageForScan}`
            skipNextQuoteKeyRef.current = dedupKey

            setScreen(routableAddrs.length > 0 ? 'found' : 'clean')
            return
          }
        } catch (err) {
          if ((err as Error).name === 'AbortError') return
          // If pre-quote fails transiently, still let the user see their tokens and retry quoting.
        }

        const fallbackAddrs = candidates.map((t) => t.address.toLowerCase())
        setSelectedAddresses(fallbackAddrs)
        setScreen(fallbackAddrs.length > 0 ? 'found' : 'clean')
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setTokens([])
        setScanError(err instanceof Error ? err.message : 'Could not scan Base balances.')
        setScreen('found')
      } finally {
        if (!controller.signal.aborted) {
          setIsScanning(false)
        }
      }
    },
    [],
  )

  const outputAssetRef = useRef(outputAsset)
  outputAssetRef.current = outputAsset
  const slippageRef = useRef(slippageBps)
  slippageRef.current = slippageBps

  useEffect(() => {
    if (activeAddress) {
      void scanWallet(activeAddress, outputAssetRef.current, slippageRef.current)
    } else {
      scanAbortRef.current?.abort()
      setTokens([])
      setSelectedAddresses([])
      setBatchQuote(null)
      setSkippedQuotes(new Map())
      setScanError(null)
      setTxError(null)
    }
    return () => {
      scanAbortRef.current?.abort()
    }
  }, [activeAddress, scanWallet])

  const nonTargetTokens = useMemo(
    () =>
      tokens.filter((t) => t.address.toLowerCase() !== outputMeta.tokenOutAddress.toLowerCase()),
    [tokens, outputMeta.tokenOutAddress],
  )

  const thresholdTokens = useMemo(
    () => nonTargetTokens.filter((t) => isTokenWithinThreshold(t, threshold)),
    [nonTargetTokens, threshold],
  )

  const selectableTokens = useMemo(
    () => thresholdTokens.filter((t) => !skippedQuotes.has(t.address.toLowerCase())),
    [thresholdTokens, skippedQuotes],
  )

  const skippedEntries = useMemo(() => {
    const entries: Array<{ token: TokenBalance; quote: TokenQuoteResult }> = []
    for (const token of thresholdTokens) {
      const q = skippedQuotes.get(token.address.toLowerCase())
      if (q) {
        entries.push({ token, quote: q })
      }
    }
    return entries
  }, [thresholdTokens, skippedQuotes])

  const selectedSet = useMemo(
    () => new Set(selectedAddresses.map((a) => a.toLowerCase())),
    [selectedAddresses],
  )

  const selectedTokenObjects = useMemo(
    () => nonTargetTokens.filter((t) => selectedSet.has(t.address.toLowerCase())),
    [nonTargetTokens, selectedSet],
  )

  // Debounced live quote whenever the user edits tokens, flips ETH/USDC, or changes slippage.
  useEffect(() => {
    if (isScanning || screen === 'scanning' || screen === 'sweeping' || screen === 'success') {
      return
    }

    if (selectedTokenObjects.length === 0) {
      setBatchQuote(null)
      setQuoteError(null)
      setIsQuoting(false)
      return
    }

    const requestKey = `${selectedTokenObjects
      .slice(0, MAX_BATCH_TOKENS)
      .map((t) => t.address.toLowerCase())
      .join(',')}|${outputMeta.tokenOutAddress.toLowerCase()}|${slippageBps}`

    if (skipNextQuoteKeyRef.current === requestKey) {
      skipNextQuoteKeyRef.current = null
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setIsQuoting(true)
      setQuoteError(null)
      try {
        const res = await fetch('/api/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            tokens: selectedTokenObjects.slice(0, MAX_BATCH_TOKENS).map((t) => ({
              address: t.address,
              amountIn: t.rawBalance,
              symbol: t.symbol,
              decimals: t.decimals,
            })),
            tokenOut: outputMeta.tokenOutAddress,
            sweeperAddress: DUST_SWEEPER_ADDRESS,
            slippageBps,
          }),
        })
        const data = (await res.json()) as BatchQuoteResponse & { error?: string }
        if (!res.ok) {
          throw new Error(data.error || `Quote failed (${res.status})`)
        }
        if (controller.signal.aborted) return

        setBatchQuote(data)

        const failedKeys: string[] = []
        setSkippedQuotes((prev) => {
          const next = new Map(prev)
          for (const q of data.quotes) {
            const key = q.tokenIn.toLowerCase()
            if (q.status === 'ok' && q.swapData) {
              next.delete(key)
            } else {
              next.set(key, q)
              failedKeys.push(key)
            }
          }
          return next
        })

        // Keep selection strictly routable when switching output asset or threshold.
        if (failedKeys.length > 0 && data.quotableCount > 0) {
          const failedSet = new Set(failedKeys)
          const filtered = selectedAddresses.filter((addr) => !failedSet.has(addr))
          const nextKey = `${filtered.join(',')}|${outputMeta.tokenOutAddress.toLowerCase()}|${slippageBps}`
          skipNextQuoteKeyRef.current = nextKey
          setSelectedAddresses(filtered)
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setQuoteError(err instanceof Error ? err.message : 'Unable to quote right now.')
          setBatchQuote(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsQuoting(false)
        }
      }
    }, 280)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [
    isScanning,
    outputMeta.tokenOutAddress,
    screen,
    selectedAddresses,
    selectedTokenObjects,
    slippageBps,
  ])

  const executableQuotes = useMemo(
    () =>
      (batchQuote?.quotes ?? []).filter(
        (q): q is TokenQuoteResult & { swapData: `0x${string}`; minAmountOut: string } =>
          q.status === 'ok' && Boolean(q.swapData) && Boolean(q.minAmountOut),
      ),
    [batchQuote],
  )

  // Handle EIP-5792 batch completion (parse exact Swept event logs & fetch real stats).
  useEffect(() => {
    if (!batchId || !callsStatus) return

    if (callsStatus.status === 'failure') {
      triggerHaptic('error')
      setBatchId(null)
      setAwaitingSignature(false)
      setTxError('Failed. Nothing moved. Retry?')
      setScreen('found')
      return
    }

    if (callsStatus.status === 'success') {
      const pending = pendingSweepRef.current
      const elapsedSec =
        sweepStartedAtRef.current > 0
          ? Math.max(0.5, (performance.now() - sweepStartedAtRef.current) / 1000)
          : 2.1

      const receipts = callsStatus.receipts ?? []
      const lastReceipt = receipts[receipts.length - 1]
      const txHash =
        (lastReceipt?.transactionHash as `0x${string}` | undefined) ??
        (receipts.find((r) => r.transactionHash)?.transactionHash as `0x${string}` | undefined) ??
        null

      let realizedCount = pending?.count ?? 0
      let realizedSkipped = 0
      let realizedAmountLabel = pending?.amountLabel ?? '0'
      let realizedAmountRaw = pending?.amountRaw ?? 0

      if (pending && IS_SWEEPER_DEPLOYED) {
        for (const receipt of receipts) {
          const logs = receipt.logs ?? []
          for (const log of logs) {
            if (log.address.toLowerCase() !== DUST_SWEEPER_ADDRESS.toLowerCase()) continue
            try {
              const decoded = decodeEventLog({
                abi: DUST_SWEEPER_ABI,
                data: log.data,
                topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
              })
              if (decoded.eventName === 'Swept') {
                realizedCount = Number(decoded.args.succeededCount)
                realizedSkipped = Number(decoded.args.skippedCount)
                const rawNetStr = decoded.args.netOut.toString()
                realizedAmountLabel = formatWeiAmount(
                  rawNetStr,
                  pending.tokenOutDecimals,
                  pending.asset === 'ETH' ? 4 : 2,
                )
                const parsedHuman = Number(
                  formatUnits(decoded.args.netOut, pending.tokenOutDecimals),
                )
                if (Number.isFinite(parsedHuman) && parsedHuman > 0) {
                  realizedAmountRaw = parsedHuman
                }
              }
            } catch {
              // Ignore non-Swept logs.
            }
          }
        }
      }

      const summary: SweepReceiptSummary = {
        count: Math.max(1, realizedCount),
        skippedCount: realizedSkipped,
        amountLabel: realizedAmountLabel,
        amountRaw: realizedAmountRaw,
        usdLabel: pending?.usdLabel ?? '$0.00',
        usdValue: pending?.usdValue ?? 0,
        asset: pending?.asset ?? outputAsset,
        durationSec: elapsedSec,
        txHash,
        tokenSymbols: pending?.tokenSymbols ?? [],
        tokenIcons: pending?.tokenIcons ?? [],
      }

      setLastSweepSummary(summary)
      setSweepStats(null)
      setBatchId(null)
      setAwaitingSignature(false)
      setScreen('success')
      triggerHaptic('success')

      // Load real 24h on-chain percentile stats in background (no-op if not deployed).
      if (IS_SWEEPER_DEPLOYED) {
        void fetch(`/api/stats?netOutUsd=${encodeURIComponent(summary.usdValue.toFixed(2))}`)
          .then((r) => (r.ok ? (r.json() as Promise<SweepStatsResponse>) : null))
          .then((data) => {
            if (data) setSweepStats(data)
          })
          .catch(() => undefined)
      }
    }
  }, [batchId, callsStatus, outputAsset])

  function handleConnectWallet() {
    if (!canUseEvmWallet) return
    setConnectError(null)
    const preferred = prefersHostConnector
      ? (connectors.find((c) => c.id.toLowerCase().includes('farcaster')) ?? connectors[0])
      : (connectors.find((c) => c.id === 'injected') ??
        connectors.find((c) => !c.id.toLowerCase().includes('farcaster')) ??
        connectors[0])

    if (!preferred) {
      setConnectError('No compatible wallet found.')
      return
    }

    connect(
      { connector: preferred, chainId: base.id },
      {
        onError: (err) => {
          const msg = err instanceof Error ? err.message : ''
          if (!msg.toLowerCase().includes('rejected') && !msg.toLowerCase().includes('denied')) {
            setConnectError(msg.slice(0, 90) || 'Connection failed.')
          }
        },
      },
    )
  }

  function handleToggleToken(addr: string) {
    triggerHaptic('selection')
    const key = addr.toLowerCase()
    setSelectedAddresses((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key)
      }
      if (prev.length >= MAX_BATCH_TOKENS) {
        return prev
      }
      return [...prev, key]
    })
  }

  function handleChangeOutputAsset(next: OutputAsset) {
    if (next === outputAsset) return
    triggerHaptic('selection')
    const nextMeta = getOutputTokenMeta(next)
    setOutputAsset(next)
    setSkippedQuotes(new Map())
    setSelectedAddresses((prev) =>
      prev.filter((addr) => addr !== nextMeta.tokenOutAddress.toLowerCase()),
    )
  }

  function handleChangeThreshold(next: DustThreshold) {
    if (next === threshold) return
    triggerHaptic('selection')
    setThreshold(next)
    const matching = nonTargetTokens
      .filter((t) => isTokenWithinThreshold(t, next) && !skippedQuotes.has(t.address.toLowerCase()))
      .slice(0, MAX_BATCH_TOKENS)
      .map((t) => t.address.toLowerCase())
    setSelectedAddresses(matching)
  }

  function handleShowAllFromClean() {
    triggerHaptic('selection')
    setThreshold(null)
    const allSelectable = nonTargetTokens
      .filter((t) => !skippedQuotes.has(t.address.toLowerCase()))
      .slice(0, MAX_BATCH_TOKENS)
      .map((t) => t.address.toLowerCase())
    setSelectedAddresses(allSelectable)
    setScreen('found')
  }

  function handleInspectAddress(raw: string) {
    const trimmed = raw.trim()
    if (!isAddress(trimmed)) return
    setInspectedAddress(getAddress(trimmed))
  }

  function handleTryDemo() {
    triggerHaptic('light')
    setInspectedAddress(DEMO_WALLET)
  }

  function handleExitPreview() {
    setInspectedAddress(null)
  }

  async function handleAddMiniApp() {
    triggerHaptic('light')
    const result = await promptAddMiniApp()
    if (result === 'added') {
      setAddedMiniApp(true)
      triggerHaptic('success')
    }
  }

  async function handleExecuteSweep() {
    if (!canUseEvmWallet || !IS_SWEEPER_DEPLOYED || !batchQuote || executableQuotes.length === 0) {
      return
    }

    triggerHaptic('light')
    setTxError(null)
    setBatchId(null)
    resetSendCalls()

    const amountDecimals = outputAsset === 'ETH' ? 4 : 2
    const amountLabel = formatWeiAmount(
      batchQuote.netOut,
      batchQuote.tokenOutDecimals,
      amountDecimals,
    )
    const amountRaw = Number(formatUnits(BigInt(batchQuote.netOut), batchQuote.tokenOutDecimals))

    const tokenLookup = new Map(tokens.map((t) => [t.address.toLowerCase(), t]))
    const sweptTokens = executableQuotes
      .map((q) => tokenLookup.get(q.tokenIn.toLowerCase()))
      .filter((t): t is TokenBalance => Boolean(t))

    pendingSweepRef.current = {
      count: executableQuotes.length,
      amountLabel,
      amountRaw: Number.isFinite(amountRaw) ? amountRaw : 0,
      usdLabel: formatUsd(batchQuote.netOutUsd),
      usdValue: batchQuote.netOutUsd,
      asset: outputAsset,
      tokenOutDecimals: batchQuote.tokenOutDecimals,
      tokenSymbols: sweptTokens.map((t) => t.symbol),
      tokenIcons: sweptTokens.map((t) => ({ symbol: t.symbol, iconUrl: t.iconUrl })),
    }

    sweepStartedAtRef.current = performance.now()
    setAwaitingSignature(true)
    setScreen('sweeping')

    try {
      const approveCalls = executableQuotes.map((q) => ({
        to: q.tokenIn,
        data: encodeFunctionData({
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [DUST_SWEEPER_ADDRESS, BigInt(q.amountIn)],
        }),
      }))

      const sweepCall = {
        to: DUST_SWEEPER_ADDRESS,
        data: encodeFunctionData({
          abi: DUST_SWEEPER_ABI,
          functionName: 'sweepBatch',
          args: [
            executableQuotes.map((q) => ({
              tokenIn: q.tokenIn,
              amountIn: BigInt(q.amountIn),
              minAmountOut: BigInt(q.minAmountOut),
              swapData: q.swapData,
            })),
            outputMeta.tokenOutAddress,
            BigInt(batchQuote.minTotalOut),
            outputMeta.unwrapToNative,
          ],
        }),
      }

      const result = await sendCallsAsync({
        chainId: base.id,
        calls: [...approveCalls, sweepCall],
        experimental_fallback: true,
      })

      setAwaitingSignature(false)
      setBatchId(result.id)
    } catch (err) {
      triggerHaptic('error')
      setAwaitingSignature(false)
      setScreen('found')
      setTxError(extractWalletError(err))
    }
  }

  function handleCastSweep() {
    triggerHaptic('light')
    void composeSweepCast({
      summary: screen === 'success' ? lastSweepSummary : null,
      stats: screen === 'success' ? sweepStats : null,
      username: farcaster.username,
      isMiniApp: farcaster.isMiniApp,
    })
  }

  function handleDoneAfterSuccess() {
    triggerHaptic('light')
    setLastSweepSummary(null)
    setSweepStats(null)
    if (activeAddress) {
      void scanWallet(activeAddress, outputAsset, slippageBps)
    } else {
      setScreen('found')
    }
  }

  // While Farcaster host is resolving or auto-connecting, avoid flashing the browser landing screen.
  if (!activeAddress) {
    if (!farcaster.ready || (farcaster.isMiniApp && isConnecting)) {
      return <ScanScreen phase="connecting" />
    }
    return (
      <BrowserLanding
        canUseEvmWallet={canUseEvmWallet}
        isConnecting={isConnecting}
        connectError={connectError}
        onConnectWallet={handleConnectWallet}
        onTryDemo={handleTryDemo}
        onInspectAddress={handleInspectAddress}
      />
    )
  }

  const selectedUsdTotal = selectedTokenObjects.reduce((sum, t) => sum + (t.usdValue ?? 0), 0)
  const hiddenAboveFilterCount = Math.max(0, nonTargetTokens.length - thresholdTokens.length)

  return (
    <>
      {screen === 'scanning' ? (
        <ScanScreen phase="scanning" />
      ) : screen === 'sweeping' ? (
        <SweepProgress
          tokens={selectedTokenObjects}
          outputAsset={outputAsset}
          awaitingSignature={awaitingSignature}
          isMiniApp={farcaster.isMiniApp}
        />
      ) : screen === 'success' && lastSweepSummary ? (
        <SweepResult
          address={activeAddress}
          username={farcaster.username}
          pfpUrl={farcaster.pfpUrl}
          summary={lastSweepSummary}
          stats={sweepStats}
          isMiniApp={farcaster.isMiniApp}
          isAddedMiniApp={isAddedMiniApp}
          canShareCast={canShareCast || farcaster.isMiniApp}
          onCast={handleCastSweep}
          onAddMiniApp={() => void handleAddMiniApp()}
          onDone={handleDoneAfterSuccess}
        />
      ) : screen === 'clean' ? (
        <CleanScreen
          address={activeAddress}
          username={farcaster.username}
          pfpUrl={farcaster.pfpUrl}
          isPreview={isReadOnlyInspect}
          isMiniApp={farcaster.isMiniApp}
          isAddedMiniApp={isAddedMiniApp}
          canShareCast={canShareCast || farcaster.isMiniApp}
          hiddenAboveFilterCount={hiddenAboveFilterCount}
          isScanning={isScanning}
          onShowAllTokens={handleShowAllFromClean}
          onRescan={() => void scanWallet(activeAddress, outputAsset, slippageBps)}
          onAddMiniApp={() => void handleAddMiniApp()}
          onCast={handleCastSweep}
          onExitPreview={handleExitPreview}
          onOpenSettings={() => setShowSettingsSheet(true)}
        />
      ) : (
        <DustSummary
          address={activeAddress}
          username={farcaster.username}
          pfpUrl={farcaster.pfpUrl}
          isPreview={isReadOnlyInspect}
          isConnected={isConnected}
          isConnecting={isConnecting}
          isWrongChain={isWrongChain}
          isSwitching={isSwitching}
          canUseEvmWallet={canUseEvmWallet}
          outputAsset={outputAsset}
          onChangeOutputAsset={handleChangeOutputAsset}
          selectedTokens={selectedTokenObjects}
          skippedCount={skippedEntries.length}
          batchQuote={batchQuote}
          isQuoting={isQuoting}
          executableCount={executableQuotes.length}
          errorMessage={txError ?? scanError ?? quoteError}
          onOpenEdit={() => {
            triggerHaptic('light')
            setShowEditSheet(true)
          }}
          onOpenSettings={() => {
            triggerHaptic('light')
            setShowSettingsSheet(true)
          }}
          onExitPreview={handleExitPreview}
          onConnectWallet={handleConnectWallet}
          onSwitchChain={() => switchChain({ chainId: base.id })}
          onSweep={() => void handleExecuteSweep()}
          onRetryScan={
            scanError ? () => void scanWallet(activeAddress, outputAsset, slippageBps) : undefined
          }
        />
      )}

      <TokenSheet
        open={showEditSheet}
        threshold={threshold}
        onChangeThreshold={handleChangeThreshold}
        selectableTokens={selectableTokens}
        skippedEntries={skippedEntries}
        selectedSet={selectedSet}
        selectedCount={selectedTokenObjects.length}
        selectedUsdTotal={selectedUsdTotal}
        onToggleToken={handleToggleToken}
        onClose={() => setShowEditSheet(false)}
      />

      <SettingsSheet
        open={showSettingsSheet}
        isMiniApp={farcaster.isMiniApp}
        isAddedMiniApp={isAddedMiniApp}
        isConnected={isConnected}
        isScanning={isScanning}
        slippageBps={slippageBps}
        onChangeSlippage={(bps) => {
          triggerHaptic('selection')
          setSlippageBps(bps)
        }}
        onRescan={() => void scanWallet(activeAddress, outputAsset, slippageBps)}
        onInspectAddress={handleInspectAddress}
        onInspectDemo={handleTryDemo}
        onAddMiniApp={() => void handleAddMiniApp()}
        onDisconnect={() => {
          disconnect()
          setInspectedAddress(null)
        }}
        onClose={() => setShowSettingsSheet(false)}
      />
    </>
  )
}
