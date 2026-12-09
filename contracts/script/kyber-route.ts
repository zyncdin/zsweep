// Fetches a live KyberSwap Base route for the given sweeper and prints
// abi.encode(uint256 amountOut, bytes swapData) as 0x-hex for Foundry `vm.ffi`.
//
// Usage: bun script/kyber-route.ts <tokenIn> <tokenOut> <amountIn> <sweeper> [slippageBps]
// Dependency-free on purpose so it runs from the Foundry project root.

const API = 'https://aggregator-api.kyberswap.com/base/api/v1'
const HEADERS = { Accept: 'application/json', 'x-client-id': 'zsweep' }

function fail(message: string): never {
  process.stderr.write(`kyber-route: ${message}\n`)
  process.exit(1)
}

const [tokenIn, tokenOut, amountIn, sweeper, slippage = '100'] = process.argv.slice(2)
if (!tokenIn || !tokenOut || !amountIn || !sweeper) {
  fail('usage: kyber-route.ts <tokenIn> <tokenOut> <amountIn> <sweeper> [slippageBps]')
}

const routeRes = await fetch(
  `${API}/routes?tokenIn=${tokenIn}&tokenOut=${tokenOut}&amountIn=${BigInt(amountIn).toString()}`,
  { headers: HEADERS },
)
const route = (await routeRes.json()) as {
  code?: number
  message?: string
  data?: { routeSummary?: unknown }
}
if (route.code !== 0 || !route.data?.routeSummary) fail(`routes: ${route.message ?? routeRes.status}`)

const buildRes = await fetch(`${API}/route/build`, {
  method: 'POST',
  headers: { ...HEADERS, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    routeSummary: route.data.routeSummary,
    sender: sweeper,
    recipient: sweeper,
    slippageTolerance: Number(slippage),
    deadline: Math.floor(Date.now() / 1000) + 1200,
    enableGasEstimation: false,
  }),
})
const built = (await buildRes.json()) as {
  code?: number
  message?: string
  data?: { amountOut?: string; data?: string }
}
const amountOut = built.data?.amountOut
const data = built.data?.data
if (built.code !== 0 || !amountOut || !data?.startsWith('0x')) {
  fail(`build: ${built.message ?? buildRes.status}`)
}

const word = (n: bigint) => n.toString(16).padStart(64, '0')
const hex = data.slice(2)
const padded = hex.padEnd(Math.ceil(hex.length / 64) * 64, '0')
process.stdout.write(`0x${word(BigInt(amountOut))}${word(64n)}${word(BigInt(hex.length / 2))}${padded}`)
