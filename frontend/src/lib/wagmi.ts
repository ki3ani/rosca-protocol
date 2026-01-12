import { http, createConfig, createStorage } from "wagmi";
import { mainnet, sepolia, hardhat } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";

// Check if we're in demo mode (local Anvil mainnet fork)
const isDemo = process.env.NEXT_PUBLIC_CHAIN_MODE === "demo";
const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";

export const config = createConfig({
  // Demo mode uses mainnet fork, production uses Sepolia
  chains: isDemo ? [mainnet, hardhat] : [sepolia, hardhat],
  connectors: [
    metaMask(),
    injected({ target: "metaMask" }),
  ],
  storage: createStorage({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  }),
  transports: {
    [mainnet.id]: http(rpcUrl),
    [sepolia.id]: http("https://eth-sepolia.g.alchemy.com/v2/EQAACaHgGN1IrnYVMc8k6"),
    [hardhat.id]: http(rpcUrl),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
