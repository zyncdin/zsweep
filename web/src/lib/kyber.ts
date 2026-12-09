import { type Address, decodeFunctionData, type Hex } from 'viem'

/**
 * KyberSwap MetaAggregationRouterV2 `swap(SwapExecutionParams)` (selector 0xe21fd0e9),
 * the entry point returned by the Base aggregator `/route/build` endpoint.
 */
export const KYBER_META_ROUTER_V2_ABI = [
  {
    type: 'function',
    name: 'swap',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'execution',
        type: 'tuple',
        components: [
          { name: 'callTarget', type: 'address' },
          { name: 'approveTarget', type: 'address' },
          { name: 'targetData', type: 'bytes' },
          {
            name: 'desc',
            type: 'tuple',
            components: [
              { name: 'srcToken', type: 'address' },
              { name: 'dstToken', type: 'address' },
              { name: 'srcReceivers', type: 'address[]' },
              { name: 'srcAmounts', type: 'uint256[]' },
              { name: 'feeReceivers', type: 'address[]' },
              { name: 'feeAmounts', type: 'uint256[]' },
              { name: 'dstReceiver', type: 'address' },
              { name: 'amount', type: 'uint256' },
              { name: 'minReturnAmount', type: 'uint256' },
              { name: 'flags', type: 'uint256' },
              { name: 'permit', type: 'bytes' },
            ],
          },
          { name: 'clientData', type: 'bytes' },
        ],
      },
    ],
    outputs: [
      { name: 'returnAmount', type: 'uint256' },
      { name: 'gasUsed', type: 'uint256' },
    ],
  },
] as const

export interface ExpectedKyberSwap {
  tokenIn: Address
  tokenOut: Address
  amountIn: bigint
  recipient: Address
  /** Expected minimum output (slippage-adjusted); router minReturnAmount must be within 2% of this floor. */
  minAmountOut?: bigint
}

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Decodes KyberSwap router calldata and checks it does exactly what was requested:
 * correct tokens and amount, output delivered to the sweeper, and no extra fee receivers.
 * Returns `null` when the calldata is acceptable, otherwise a human-readable rejection reason.
 */
export function verifyKyberSwapCalldata(data: Hex, expected: ExpectedKyberSwap): string | null {
  let decoded: ReturnType<typeof decodeFunctionData<typeof KYBER_META_ROUTER_V2_ABI>>
  try {
    decoded = decodeFunctionData({ abi: KYBER_META_ROUTER_V2_ABI, data })
  } catch {
    return 'Unrecognized router calldata'
  }
  if (decoded.functionName !== 'swap') {
    return 'Unexpected router function'
  }

  const { desc } = decoded.args[0]
  if (!eq(desc.srcToken, expected.tokenIn)) return 'Calldata input token mismatch'
  if (!eq(desc.dstToken, expected.tokenOut)) return 'Calldata output token mismatch'
  if (desc.amount !== expected.amountIn) return 'Calldata input amount mismatch'
  if (!eq(desc.dstReceiver, expected.recipient)) return 'Calldata recipient is not the sweeper'
  if (desc.feeReceivers.length > 0 || desc.feeAmounts.some((fee) => fee > 0n)) {
    return 'Calldata contains unexpected fee receivers'
  }
  if (desc.srcReceivers.length !== desc.srcAmounts.length) {
    return 'Calldata source receiver arrays are mismatched'
  }
  if (desc.srcAmounts.length > 0) {
    const srcTotal = desc.srcAmounts.reduce((sum, amt) => sum + amt, 0n)
    if (srcTotal > desc.amount) return 'Calldata source amounts exceed input amount'
  }
  if (desc.permit && desc.permit !== '0x') {
    return 'Calldata contains unexpected permit payload'
  }
  if (desc.minReturnAmount === 0n) return 'Calldata has no minimum return'
  if (expected.minAmountOut !== undefined && expected.minAmountOut > 0n) {
    // Allow up to 2% rounding/build variance while rejecting near-zero or stripped floors.
    const floor = (expected.minAmountOut * 98n) / 100n
    if (desc.minReturnAmount < floor) {
      return 'Calldata minimum return is below expected slippage floor'
    }
  }
  return null
}
