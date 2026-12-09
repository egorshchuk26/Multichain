import { createPublicClient, createWalletClient, custom, http } from 'viem'
import { sepolia } from 'viem/chains'
import 'viem/window'

export const publicClient = createPublicClient({
  chain: sepolia,
  transport: http('https://ethereum-sepolia-rpc.publicnode.com'),
})

export function connectWallet() {
  if (!window.ethereum) throw new Error('Install MetaMask to continue.')
  return createWalletClient({ chain: sepolia, transport: custom(window.ethereum) })
}
