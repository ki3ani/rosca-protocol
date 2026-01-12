import { http, createConfig, createStorage } from "wagmi";
import { mainnet, sepolia } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";

// Check if we're in demo mode (local Anvil mainnet fork)
const isDemo = process.env.NEXT_PUBLIC_CHAIN_MODE === "demo";

// RPC URLs
const demoRpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";
const sepoliaRpcUrl = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://rpc.sepolia.org";

// Demo mode config (local Anvil mainnet fork)
const demoConfig = createConfig({
  chains: [mainnet],
  connectors: [metaMask(), injected({ target: "metaMask" })],
  storage: createStorage({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  }),
  transports: {
    [mainnet.id]: http(demoRpcUrl),
  },
  ssr: true,
});

// Production config (Sepolia testnet)
const prodConfig = createConfig({
  chains: [sepolia],
  connectors: [metaMask(), injected({ target: "metaMask" })],
  storage: createStorage({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  }),
  transports: {
    [sepolia.id]: http(sepoliaRpcUrl),
  },
  ssr: true,
});

export const config = isDemo ? demoConfig : prodConfig;

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
