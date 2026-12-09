import { createBaseWagmiConfig } from '@zyncdin/web3-evm'
import { BASE_RPC_URL } from './config'

export const wagmiConfig = createBaseWagmiConfig({
  rpcUrl: BASE_RPC_URL,
})
