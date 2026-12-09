export const DUST_SWEEPER_ABI = [
  {
    type: 'function',
    name: 'sweepBatch',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 'orders',
        type: 'tuple[]',
        components: [
          { name: 'tokenIn', type: 'address' },
          { name: 'amountIn', type: 'uint256' },
          { name: 'minAmountOut', type: 'uint256' },
          { name: 'swapData', type: 'bytes' },
        ],
      },
      { name: 'tokenOut', type: 'address' },
      { name: 'minTotalOut', type: 'uint256' },
      { name: 'unwrapToNative', type: 'bool' },
    ],
    outputs: [
      { name: 'netOut', type: 'uint256' },
      { name: 'feeAmount', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'sweepWithPermit2',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 'permit',
        type: 'tuple',
        components: [
          {
            name: 'permitted',
            type: 'tuple[]',
            components: [
              { name: 'token', type: 'address' },
              { name: 'amount', type: 'uint256' },
            ],
          },
          { name: 'nonce', type: 'uint256' },
          { name: 'deadline', type: 'uint256' },
        ],
      },
      { name: 'signature', type: 'bytes' },
      {
        name: 'orders',
        type: 'tuple[]',
        components: [
          { name: 'tokenIn', type: 'address' },
          { name: 'amountIn', type: 'uint256' },
          { name: 'minAmountOut', type: 'uint256' },
          { name: 'swapData', type: 'bytes' },
        ],
      },
      { name: 'tokenOut', type: 'address' },
      { name: 'minTotalOut', type: 'uint256' },
      { name: 'unwrapToNative', type: 'bool' },
    ],
    outputs: [
      { name: 'netOut', type: 'uint256' },
      { name: 'feeAmount', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'FEE_BPS',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint16' }],
  },
  {
    type: 'function',
    name: 'FEE_RECIPIENT',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'ROUTER',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'WETH',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'event',
    name: 'Swept',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'tokenOut', type: 'address', indexed: true },
      { name: 'succeededCount', type: 'uint256', indexed: false },
      { name: 'skippedCount', type: 'uint256', indexed: false },
      { name: 'netOut', type: 'uint256', indexed: false },
      { name: 'feeAmount', type: 'uint256', indexed: false },
      { name: 'unwrappedToNative', type: 'bool', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'TokenSkipped',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'tokenIn', type: 'address', indexed: true },
      { name: 'refundedAmount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'RefundFailed',
    inputs: [
      { name: 'user', type: 'address', indexed: true },
      { name: 'tokenIn', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'AllowanceResetFailed',
    inputs: [{ name: 'tokenIn', type: 'address', indexed: true }],
  },
  {
    type: 'event',
    name: 'FeeWaived',
    inputs: [
      { name: 'tokenOut', type: 'address', indexed: true },
      { name: 'feeAmount', type: 'uint256', indexed: false },
    ],
  },
] as const

export const ERC20_ABI = [
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const
