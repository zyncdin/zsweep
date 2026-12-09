'use client'

import { sdk } from '@farcaster/miniapp-sdk'
import { useHasCapability } from '@zyncdin/surfaces'
import { Badge, Button, Card, cn, SafeArea, TextField } from '@zyncdin/ui'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Loader2,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { type Address, BaseError, encodeFunctionData, getAddress, isAddress } from 'viem'
import {
  useCallsStatus,
  useConnect,
  useConnection,
  useConnectors,
  useSendCalls,
  useSwitchChain,
} from 'wagmi'
import { base } from 'wagmi/chains'
import { DUST_SWEEPER_ABI, ERC20_ABI } from '@/lib/abi'
import {
  APP_URL,
  DEFAULT_SLIPPAGE_BPS,
  DEMO_WALLET,
  DUST_SWEEPER_ADDRESS,
  FEE_BPS,
  getOutputTokenMeta,
  IS_SWEEPER_DEPLOYED,
  KYBERSWAP_ROUTER_V2,
  MAX_BATCH_TOKENS,
  V4_LIMIT_HOOK_URL,
} from '@/lib/config'
import { formatUsd, formatWeiAmount, shortenAddress } from '@/lib/format'
import type {
  BatchQuoteResponse,
  DustThreshold,
  OutputAsset,
  TokenBalance,
  TokenQuoteResult,
  TokenScanResponse,
} from '@/lib/types'
import { TokenRow } from './TokenRow'

const THRESHOLD_OPTIONS: Array<{ label: string; value: DustThreshold }> = [
  { label: '<$5', value: 5 },
  { label: '<$25', value: 25 },
  { label: 'All', value: null },
]

const SLIPPAGE_OPTIONS = [
  { label: '0.5%', bps: 50 },
  { label: '1%', bps: 100 },
  { label: '2%', bps: 200 },
]

function extractWalletError(err: unknown): string {
  if (err instanceof BaseError) {
    const rejected = err.walk(
      (e) =>
        (e as { name?: string; code?: number })?.name === 'UserRejectedRequestError' ||
        (e as { code?: number })?.code === 4001,
    )
    if (rejected) {
      return 'Signature cancelled in wallet.'
    }
    return err.shortMessage || err.message
  }
  if (err instanceof Error) {
    if (
      err.message.toLowerCase().includes('user rejected') ||
      err.message.toLowerCase().includes('user denied')
    ) {
      return 'Signature cancelled in wallet.'
    }
    return err.message
  }
  return 'Sweep failed. Please try again.'
}

export function SweeperApp() {
  const { address: connectedAddress, isConnected, chainId } = useConnection()
  const connectors = useConnectors()
  const { mutate: connect, isPending: isConnecting } = useConnect()
  const { mutate: switchChain, isPending: isSwitching } = useSwitchChain()

  const canUseEvmWallet = useHasCapability('wallet.evm')
  const canShareCast = useHasCapability('host.shareCast')
  const prefersHostConnector = useHasCapability('host.readySignal')

  const [inspectedAddress, setInspectedAddress] = useState<Address | null>(null)
  const [addressInput, setAddressInput] = useState('')
  const [addressInputError, setAddressInputError] = useState<string | null>(null)
  const [showInspectInput, setShowInspectInput] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showSafety, setShowSafety] = useState(false)

  const activeAddress: Address | null = inspectedAddress ?? connectedAddress ?? null
  const isReadOnlyInspect =
    inspectedAddress !== null &&
    (!connectedAddress || inspectedAddress.toLowerCase() !== connectedAddress.toLowerCase())

  const [tokens, setTokens] = useState<TokenBalance[]>([])
  const [isScanning, setIsScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)

  const [threshold, setThreshold] = useState<DustThreshold>(25)
  const [outputAsset, setOutputAsset] = useState<OutputAsset>('ETH')
  const [slippageBps, setSlippageBps] = useState<number>(DEFAULT_SLIPPAGE_BPS)
  const [selectedAddresses, setSelectedAddresses] = useState<string[]>([])

  const [batchQuote, setBatchQuote] = useState<BatchQuoteResponse | null>(null)
  const [isQuoting, setIsQuoting] = useState(false)
  const [quoteError, setQuoteError] = useState<string | null>(null)

  const [txError, setTxError] = useState<string | null>(null)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [lastSweepSummary, setLastSweepSummary] = useState<{
    count: number
    amountLabel: string
    asset: OutputAsset
  } | null>(null)

  const {
    mutateAsync: sendCallsAsync,
    isPending: isSendingCalls,
    reset: resetSendCalls,
  } = useSendCalls()

  const { data: callsStatus } = useCallsStatus({
    id: batchId ?? '',
    query: {
      enabled: Boolean(batchId),
      refetchInterval: (query) =>
        query.state.data?.status === 'pending' || !query.state.data ? 2000 : false,
    },
  })

  const outputMeta = useMemo(() => getOutputTokenMeta(outputAsset), [outputAsset])

  useEffect(() => {
    if (connectedAddress && inspectedAddress?.toLowerCase() === connectedAddress.toLowerCase()) {
      setInspectedAddress(null)
    }
  }, [connectedAddress, inspectedAddress])

  const scanWallet = useCallback(async (target: Address) => {
    setIsScanning(true)
    setScanError(null)
    setBatchQuote(null)
    setQuoteError(null)
    setSelectedAddresses([])
    setTxError(null)
    setBatchId(null)

    try {
      const res = await fetch(`/api/tokens?address=${encodeURIComponent(target)}`, {
        cache: 'no-store',
      })
      const data = (await res.json()) as TokenScanResponse & { error?: string }
      if (!res.ok) {
        throw new Error(data.error || `Scan failed (HTTP ${res.status})`)
      }

      setTokens(data.tokens)

      const initialSelection = data.tokens
        .filter((t) => t.usdValue !== null && t.usdValue > 0.01 && t.usdValue <= 25)
        .slice(0, 8)
        .map((t) => t.address.toLowerCase())

      setSelectedAddresses(initialSelection)
    } catch (err) {
      setTokens([])
      setScanError(err instanceof Error ? err.message : 'Failed to load Base tokens')
    } finally {
      setIsScanning(false)
    }
  }, [])

  useEffect(() => {
    if (activeAddress) {
      void scanWallet(activeAddress)
    } else {
      setTokens([])
      setSelectedAddresses([])
      setBatchQuote(null)
      setScanError(null)
    }
  }, [activeAddress, scanWallet])

  useEffect(() => {
    if (callsStatus?.status === 'success' && activeAddress) {
      const timer = setTimeout(() => {
        void scanWallet(activeAddress)
      }, 2500)
      return () => clearTimeout(timer)
    }
  }, [callsStatus?.status, activeAddress, scanWallet])

  const visibleTokens = useMemo(() => {
    return tokens.filter((t) => {
      if (t.address.toLowerCase() === outputMeta.tokenOutAddress.toLowerCase()) {
        return false
      }
      if (threshold === null) return true
      if (t.usdValue === null) return true
      return t.usdValue <= threshold
    })
  }, [tokens, threshold, outputMeta.tokenOutAddress])

  const selectedSet = useMemo(
    () => new Set(selectedAddresses.map((a) => a.toLowerCase())),
    [selectedAddresses],
  )

  const selectedTokenObjects = useMemo(
    () =>
      tokens.filter(
        (t) =>
          selectedSet.has(t.address.toLowerCase()) &&
          t.address.toLowerCase() !== outputMeta.tokenOutAddress.toLowerCase(),
      ),
    [tokens, selectedSet, outputMeta.tokenOutAddress],
  )

  useEffect(() => {
    if (selectedTokenObjects.length === 0) {
      setBatchQuote(null)
      setQuoteError(null)
      setIsQuoting(false)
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
          throw new Error(data.error || `Quote failed (HTTP ${res.status})`)
        }
        setBatchQuote(data)
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setQuoteError(err instanceof Error ? err.message : 'Unable to quote batch')
          setBatchQuote(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsQuoting(false)
        }
      }
    }, 320)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [selectedTokenObjects, outputMeta.tokenOutAddress, slippageBps])

  const quoteMap = useMemo(() => {
    const map = new Map<string, TokenQuoteResult>()
    if (batchQuote) {
      for (const q of batchQuote.quotes) {
        map.set(q.tokenIn.toLowerCase(), q)
      }
    }
    return map
  }, [batchQuote])

  const executableQuotes = useMemo(
    () =>
      (batchQuote?.quotes ?? []).filter(
        (q): q is TokenQuoteResult & { swapData: `0x${string}`; minAmountOut: string } =>
          q.status === 'ok' && Boolean(q.swapData) && typeof q.minAmountOut === 'string',
      ),
    [batchQuote],
  )

  function toggleToken(addr: string) {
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

  function handleSelectDust() {
    setSelectedAddresses(
      visibleTokens.slice(0, MAX_BATCH_TOKENS).map((t) => t.address.toLowerCase()),
    )
  }

  function handleInspectSample() {
    setAddressInputError(null)
    setAddressInput(DEMO_WALLET)
    setInspectedAddress(DEMO_WALLET)
    setShowSettings(false)
  }

  function handleInspectManual(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = addressInput.trim()
    if (!isAddress(trimmed)) {
      setAddressInputError('Enter a valid 0x Base address.')
      return
    }
    setAddressInputError(null)
    setInspectedAddress(getAddress(trimmed))
    setShowSettings(false)
    setShowInspectInput(false)
  }

  function handleConnectWallet() {
    if (!canUseEvmWallet) return
    const preferred = prefersHostConnector
      ? (connectors.find((c) => c.id.toLowerCase().includes('farcaster')) ?? connectors[0])
      : (connectors.find((c) => c.id === 'injected') ??
        connectors.find((c) => !c.id.toLowerCase().includes('farcaster')) ??
        connectors[0])
    if (preferred) {
      connect({ connector: preferred, chainId: base.id })
    }
  }

  async function handleExecuteSweep() {
    if (!canUseEvmWallet || !IS_SWEEPER_DEPLOYED || !batchQuote || executableQuotes.length === 0) {
      return
    }
    setTxError(null)
    setBatchId(null)
    resetSendCalls()

    const formattedNet = formatWeiAmount(
      batchQuote.netOut,
      batchQuote.tokenOutDecimals,
      outputAsset === 'ETH' ? 5 : 2,
    )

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

      setLastSweepSummary({
        count: executableQuotes.length,
        amountLabel: formattedNet,
        asset: outputAsset,
      })
      setBatchId(result.id)
    } catch (err) {
      setTxError(extractWalletError(err))
    }
  }

  async function handleCastSweep() {
    if (!canShareCast) return
    const summary = lastSweepSummary
    const text = summary
      ? `Just swept ${summary.count} Base dust tokens into ${summary.amountLabel} ${summary.asset} in 1 tap with zSweep`
      : 'Just cleaned my Base wallet dust in 1 tap with zSweep'

    try {
      if (typeof sdk?.actions?.composeCast === 'function') {
        await sdk.actions.composeCast({
          text,
          embeds: [APP_URL],
          channelKey: 'base',
        })
        return
      }
    } catch {
      // Fallback to Warpcast web compose intent below.
    }

    const intentUrl = `https://warpcast.com/~/compose?text=${encodeURIComponent(
      text,
    )}&embeds[]=${encodeURIComponent(APP_URL)}&channelKey=base`
    window.open(intentUrl, '_blank', 'noopener,noreferrer')
  }

  const isWrongChain = isConnected && chainId !== base.id
  const maxReached = selectedAddresses.length >= MAX_BATCH_TOKENS
  // Prefer the fee read from the deployed contract (returned with each quote).
  const feeBps = batchQuote?.feeBps ?? FEE_BPS

  const receiptTxHashes = useMemo(() => {
    const receipts = callsStatus?.receipts ?? []
    return receipts.map((r) => r.transactionHash).filter((h): h is `0x${string}` => Boolean(h))
  }, [callsStatus])

  const netOutDisplay = useMemo(() => {
    if (!batchQuote || batchQuote.quotableCount === 0) return null
    return formatWeiAmount(
      batchQuote.netOut,
      batchQuote.tokenOutDecimals,
      outputAsset === 'ETH' ? 5 : 2,
    )
  }, [batchQuote, outputAsset])

  // Disconnected & not inspecting — focused hero card
  if (!activeAddress) {
    return (
      <div className="flex min-h-[calc(100dvh-120px)] flex-col justify-center py-4">
        <Card variant="raised" className="gap-0 rounded-3xl border border-border-strong p-6">
          <div className="mb-5">
            <Badge color="primary" variant="outline" size="md">
              <Zap className="h-3 w-3 text-primary" aria-hidden="true" />
              1-Tap Base Mini App
            </Badge>
          </div>

          <h1 className="text-[28px] font-bold leading-[1.12] tracking-[-0.025em] text-card-foreground">
            Clean your Base wallet in one tap.
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-muted-foreground">
            Batch leftover ERC-20 dust into ETH or USDC. Zero custody — honeypots auto-skip and
            refund.
          </p>

          <div className="mt-6 space-y-2.5">
            {canUseEvmWallet && (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                isPending={isConnecting}
                onPress={handleConnectWallet}
                className="h-[52px] rounded-2xl text-[15px] font-bold"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {isConnecting ? 'Connecting…' : 'Connect Wallet'}
              </Button>
            )}

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={handleInspectSample}
              className="h-11 rounded-2xl border border-border text-[13px] font-semibold"
            >
              Try sample Base wallet
            </Button>
          </div>

          <div className="mt-4">
            {!showInspectInput ? (
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => setShowInspectInput(true)}
                className="text-[12px] font-medium text-muted-foreground hover:text-foreground"
              >
                Or paste any 0x Base address
              </Button>
            ) : (
              <form onSubmit={handleInspectManual} className="space-y-2">
                <div className="flex gap-2">
                  <TextField
                    aria-label="0x Base address"
                    value={addressInput}
                    onChange={(val) => {
                      setAddressInput(val)
                      if (addressInputError) setAddressInputError(null)
                    }}
                    className="flex-1"
                  >
                    <TextField.Input
                      size="md"
                      placeholder="0x Base address"
                      className="rounded-xl font-mono text-[12px]"
                    />
                  </TextField>
                  <Button type="submit" variant="primary" size="md" className="rounded-xl">
                    Scan
                  </Button>
                </div>
                {addressInputError && (
                  <p className="px-1 text-xs text-destructive">{addressInputError}</p>
                )}
              </form>
            )}
          </div>
        </Card>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">
        {/* Hero Payout Card */}
        <Card variant="raised" className="gap-0 rounded-3xl border border-border-strong p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Net Sweep Output
            </span>

            <fieldset
              aria-label="Receive asset"
              className="inline-flex rounded-full border border-border bg-background p-0.5"
            >
              {(['ETH', 'USDC'] as const).map((asset) => (
                <Button
                  key={asset}
                  variant={outputAsset === asset ? 'primary' : 'ghost'}
                  size="sm"
                  onPress={() => setOutputAsset(asset)}
                  className={cn(
                    'h-7 rounded-full px-3 text-[12px] font-semibold',
                    outputAsset !== asset && 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {asset}
                </Button>
              ))}
            </fieldset>
          </div>

          <div className="mt-3 tabular-nums">
            {isQuoting ? (
              <div className="flex items-center gap-2.5 py-1">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                <span className="font-mono text-[22px] font-semibold text-muted-foreground">
                  Quoting…
                </span>
              </div>
            ) : netOutDisplay ? (
              <div>
                <div className="font-mono text-[32px] font-bold leading-none tracking-tight text-card-foreground">
                  {netOutDisplay}{' '}
                  <span className="text-[18px] font-semibold text-primary-soft-foreground">
                    {outputAsset}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[12px] text-muted-foreground">
                  {batchQuote && batchQuote.netOutUsd > 0 && (
                    <span className="font-mono font-medium text-success">
                      ≈ {formatUsd(batchQuote.netOutUsd)}
                    </span>
                  )}
                  <span>·</span>
                  <span>{(feeBps / 100).toFixed(1)}% fee incl.</span>
                </div>
              </div>
            ) : (
              <div>
                <div className="font-mono text-[30px] font-bold leading-none text-muted-foreground">
                  0 {outputAsset}
                </div>
                <p className="mt-2 text-[12px] text-muted-foreground">
                  {isScanning
                    ? 'Scanning Base tokens on-chain…'
                    : 'Tap tokens below to build your 1-tap sweep'}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[12px]">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-muted-foreground tabular-nums">
                {selectedTokenObjects.length}/{MAX_BATCH_TOKENS} selected
              </span>
              {visibleTokens.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={
                    selectedAddresses.length > 0 ? () => setSelectedAddresses([]) : handleSelectDust
                  }
                  className="h-auto px-1.5 py-0.5 text-[12px] font-semibold text-primary-soft-foreground hover:text-foreground"
                >
                  {selectedAddresses.length > 0 ? 'Clear' : 'Select dust'}
                </Button>
              )}
            </div>

            {isReadOnlyInspect ? (
              <Button
                variant="secondary"
                size="sm"
                onPress={() => {
                  setInspectedAddress(null)
                  setAddressInput('')
                }}
                className="h-6 rounded-full border border-border px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Preview {shortenAddress(activeAddress, 4)} · Exit
              </Button>
            ) : (
              <Badge color="neutral" variant="soft" size="sm" className="font-mono">
                {tokens.length} ERC-20s
              </Badge>
            )}
          </div>
        </Card>

        {/* Compact Filter + Tools Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {THRESHOLD_OPTIONS.map((opt) => (
              <Button
                key={opt.label}
                variant={threshold === opt.value ? 'primary' : 'secondary'}
                size="sm"
                onPress={() => setThreshold(opt.value)}
                className={cn(
                  'h-8 rounded-full border px-3 text-[12px] font-semibold',
                  threshold === opt.value
                    ? 'border-primary/60 bg-primary-soft text-primary-soft-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              isIconOnly
              isDisabled={isScanning}
              aria-label="Rescan wallet"
              onPress={() => void scanWallet(activeAddress)}
              className="h-8 w-8 rounded-full border border-border text-muted-foreground hover:text-foreground"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isScanning && 'animate-spin')}
                aria-hidden="true"
              />
            </Button>

            <Button
              variant={showSettings ? 'primary' : 'secondary'}
              size="sm"
              isIconOnly
              aria-label="Settings"
              onPress={() => setShowSettings((prev) => !prev)}
              className={cn(
                'h-8 w-8 rounded-full border',
                showSettings
                  ? 'border-primary'
                  : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Collapsible Settings & Inspect Drawer */}
        {showSettings && (
          <Card variant="outline" className="gap-3 rounded-2xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-muted-foreground">Max slippage</span>
              <div className="flex gap-1">
                {SLIPPAGE_OPTIONS.map((opt) => (
                  <Button
                    key={opt.bps}
                    variant={slippageBps === opt.bps ? 'primary' : 'ghost'}
                    size="sm"
                    onPress={() => setSlippageBps(opt.bps)}
                    className={cn(
                      'h-7 rounded-full px-3 text-[12px] font-semibold',
                      slippageBps !== opt.bps &&
                        'bg-background text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            <form onSubmit={handleInspectManual} className="space-y-1.5">
              <div className="flex gap-2">
                <TextField
                  aria-label="Inspect another 0x Base address"
                  value={addressInput}
                  onChange={(val) => {
                    setAddressInput(val)
                    if (addressInputError) setAddressInputError(null)
                  }}
                  className="flex-1"
                >
                  <TextField.Input
                    size="md"
                    placeholder="Inspect another 0x Base address"
                    className="rounded-xl font-mono text-[12px]"
                  />
                </TextField>
                <Button type="submit" variant="primary" size="md" className="rounded-xl">
                  Scan
                </Button>
              </div>
              {addressInputError && (
                <p className="px-1 text-xs text-destructive">{addressInputError}</p>
              )}
            </form>
          </Card>
        )}

        {/* Token Card List */}
        {isScanning ? (
          <div className="space-y-2">
            {['s1', 's2', 's3', 's4', 's5'].map((key) => (
              <div
                key={key}
                className="flex h-16 items-center justify-between rounded-2xl border border-border bg-card px-3.5"
              >
                <div className="flex items-center gap-3">
                  <div className="h-5 w-5 animate-pulse rounded-full bg-surface-3" />
                  <div className="h-9 w-9 animate-pulse rounded-full bg-surface-3" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-16 animate-pulse rounded bg-surface-3" />
                    <div className="h-3 w-12 animate-pulse rounded bg-secondary" />
                  </div>
                </div>
                <div className="h-4 w-14 animate-pulse rounded bg-surface-3" />
              </div>
            ))}
          </div>
        ) : scanError ? (
          <Card
            variant="outline"
            className="gap-2 rounded-2xl border border-destructive/30 bg-destructive-soft p-4 text-[13px] text-destructive-soft-foreground"
          >
            <p className="font-semibold">Couldn&apos;t load Base balances</p>
            <p className="text-xs opacity-90">{scanError}</p>
            <div className="pt-1">
              <Button
                variant="secondary"
                size="sm"
                onPress={() => void scanWallet(activeAddress)}
                className="rounded-full border border-destructive/35"
              >
                Try again
              </Button>
            </div>
          </Card>
        ) : visibleTokens.length === 0 ? (
          <Card variant="outline" className="items-center gap-1 rounded-2xl px-5 py-10 text-center">
            <p className="text-[15px] font-semibold text-card-foreground">No dust tokens found</p>
            <p className="text-[13px] text-muted-foreground">
              {tokens.length > 0
                ? `${tokens.length} token(s) sit above your filter.`
                : 'No ERC-20 dust balances detected on Base.'}
            </p>
            {tokens.length > 0 && threshold !== null && (
              <div className="pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() => setThreshold(null)}
                  className="rounded-full border border-primary/50 bg-primary-soft text-primary-soft-foreground"
                >
                  Show all tokens
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <div className="space-y-2">
            {visibleTokens.map((token) => {
              const isSelected = selectedSet.has(token.address.toLowerCase())
              return (
                <TokenRow
                  key={token.address}
                  token={token}
                  selected={isSelected}
                  disabled={!isSelected && maxReached}
                  outputAsset={outputAsset}
                  outputDecimals={outputMeta.decimals}
                  quote={quoteMap.get(token.address.toLowerCase())}
                  isQuoting={isQuoting}
                  onToggle={toggleToken}
                />
              )
            })}

            {maxReached && (
              <p className="pt-1 text-center text-[11px] text-muted-foreground">
                Max {MAX_BATCH_TOKENS} tokens per sweep batch.
              </p>
            )}
          </div>
        )}

        {/* Quiet Uniswap v4 Limit Hook Cross-Promo Card */}
        <div className="pt-2">
          {V4_LIMIT_HOOK_URL ? (
            <a
              href={V4_LIMIT_HOOK_URL}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-3.5 py-2.5 transition hover:border-primary/45 hover:bg-secondary"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-card-foreground">
                      v4-limit-hook
                    </span>
                    <Badge color="primary" variant="soft" size="sm">
                      New
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">
                    On-chain Uniswap v4 limit orders on Base
                  </p>
                </div>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                aria-hidden="true"
              />
            </a>
          ) : (
            <Card
              variant="outline"
              className="flex-row items-center justify-between gap-3 rounded-2xl bg-card px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-card-foreground">
                      v4-limit-hook
                    </span>
                    <Badge color="primary" variant="soft" size="sm">
                      New
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">
                    On-chain Uniswap v4 limit orders on Base
                  </p>
                </div>
              </div>
              <Badge color="neutral" variant="outline" size="sm">
                Soon
              </Badge>
            </Card>
          )}
        </div>
      </div>

      {/* Sticky Bottom Glass 1-Tap Sweep Dock */}
      <div className="fixed inset-x-0 bottom-0 z-30">
        <SafeArea
          edges={['bottom']}
          className="mx-auto max-w-[430px] border-t border-border bg-background/90 px-4 pt-2.5 pb-3.5 backdrop-blur-xl sm:border-x"
        >
          {quoteError && (
            <p className="mb-2 text-center text-[12px] text-destructive">{quoteError}</p>
          )}

          {/* Collapsible Zero-Custody Safety Strip directly above Sweep CTA */}
          <div className="mb-2">
            {showSafety && (
              <Card
                variant="filled"
                className="mb-2 gap-1 rounded-2xl p-3 text-[11px] leading-relaxed text-muted-foreground"
              >
                <p>• Immutable contract with no owner key — holds $0 at rest.</p>
                <p>• Failing or honeypot tokens skip individually and refund automatically.</p>
                <p>
                  • Locked to verified{' '}
                  <a
                    href={`https://basescan.org/address/${KYBERSWAP_ROUTER_V2}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-primary-soft-foreground hover:underline"
                  >
                    KyberSwap V2 Router
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  .
                </p>
              </Card>
            )}

            <Button
              variant="ghost"
              size="sm"
              fullWidth
              onPress={() => setShowSafety((prev) => !prev)}
              className="h-auto py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <span>Zero custody · {(feeBps / 100).toFixed(1)}% fee · Honeypots skipped</span>
              <ChevronUp
                className={cn('h-3 w-3 transition-transform', showSafety && 'rotate-180')}
                aria-hidden="true"
              />
            </Button>
          </div>

          {!canUseEvmWallet ? null : !isConnected || isReadOnlyInspect ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              isPending={isConnecting}
              onPress={() => {
                if (isConnected && isReadOnlyInspect) {
                  setInspectedAddress(null)
                  setAddressInput('')
                } else {
                  handleConnectWallet()
                }
              }}
              className="h-[54px] rounded-2xl text-[15px] font-bold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {isConnected && isReadOnlyInspect
                ? 'Switch to my wallet'
                : isConnecting
                  ? 'Connecting…'
                  : 'Connect Wallet to Sweep'}
            </Button>
          ) : isWrongChain ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              isPending={isSwitching}
              onPress={() => switchChain({ chainId: base.id })}
              className="h-[54px] rounded-2xl text-[15px] font-bold"
            >
              {isSwitching ? 'Switching…' : 'Switch to Base'}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              isPending={isSendingCalls}
              isDisabled={
                !IS_SWEEPER_DEPLOYED || isQuoting || isSendingCalls || executableQuotes.length === 0
              }
              onPress={() => void handleExecuteSweep()}
              className="h-[54px] rounded-2xl text-[15px] font-bold"
            >
              {isSendingCalls ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Confirm in wallet…
                </>
              ) : !IS_SWEEPER_DEPLOYED ? (
                'Preview Mode'
              ) : executableQuotes.length === 0 ? (
                'Select dust to sweep'
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Sweep {executableQuotes.length}{' '}
                    {executableQuotes.length === 1 ? 'token' : 'tokens'}
                    {netOutDisplay ? ` → ${netOutDisplay} ${outputAsset}` : ''}
                  </span>
                </>
              )}
            </Button>
          )}

          {txError && <p className="mt-2 text-center text-[12px] text-destructive">{txError}</p>}

          {batchId && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 text-[12px]">
              {callsStatus?.status === 'success' ? (
                <>
                  <Badge color="success" variant="soft" size="sm">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Swept!
                  </Badge>
                  {receiptTxHashes.map((hash) => (
                    <a
                      key={hash}
                      href={`https://basescan.org/tx/${hash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-muted-foreground hover:text-foreground"
                    >
                      BaseScan
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ))}
                  {canShareCast && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => void handleCastSweep()}
                      className="h-7 rounded-full border border-primary/50 bg-primary-soft px-3 text-[12px] font-semibold text-primary-soft-foreground"
                    >
                      <Share2 className="h-3 w-3" aria-hidden="true" />
                      Cast to /base
                    </Button>
                  )}
                </>
              ) : callsStatus?.status === 'failure' ? (
                <span className="font-medium text-destructive">
                  Batch reverted — no tokens lost.
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                  Confirming on Base…
                </span>
              )}
            </div>
          )}
        </SafeArea>
      </div>
    </>
  )
}
