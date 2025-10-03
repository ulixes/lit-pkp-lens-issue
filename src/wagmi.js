import { createConfig, http } from 'wagmi'
import { mainnet, sepolia, polygon, polygonAmoy } from 'wagmi/chains'
import { walletConnect, injected } from 'wagmi/connectors'
import { chains as lensChains } from '@lens-chain/sdk/viem'

// Custom Lens testnet chain config
const lensTestnet = {
  id: lensChains.testnet.id,
  name: lensChains.testnet.name,
  nativeCurrency: lensChains.testnet.nativeCurrency,
  rpcUrls: {
    default: { http: [lensChains.testnet.rpcUrls.default.http[0]] },
    public: { http: [lensChains.testnet.rpcUrls.default.http[0]] },
  },
  blockExplorers: lensChains.testnet.blockExplorers,
  testnet: true,
}

export const config = createConfig({
  chains: [mainnet, sepolia, polygon, polygonAmoy, lensTestnet],
  connectors: [
    injected(),
  ],
  transports: {
    [mainnet.id]: http(),
    [sepolia.id]: http(),
    [polygon.id]: http(),
    [polygonAmoy.id]: http(),
    [lensTestnet.id]: http(),
  },
})