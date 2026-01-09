import { http, createConfig, createStorage } from "wagmi";
import { sepolia, hardhat } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";

export const config = createConfig({
  chains: [sepolia, hardhat],
  connectors: [
    metaMask(),
    injected({ target: "metaMask" }),
  ],
  storage: createStorage({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  }),
  transports: {
    [sepolia.id]: http("https://eth-sepolia.g.alchemy.com/v2/EQAACaHgGN1IrnYVMc8k6"),
    [hardhat.id]: http("http://127.0.0.1:8545"),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
