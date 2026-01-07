import { http, createConfig } from "wagmi";
import { sepolia, hardhat } from "wagmi/chains";
import { metaMask } from "wagmi/connectors";

export const config = createConfig({
  chains: [sepolia, hardhat],
  // Only use MetaMask connector to avoid conflicts with other wallets
  connectors: [
    metaMask({
      dappMetadata: {
        name: "ROSCA Protocol",
        url: "https://rosca.vercel.app",
      },
    }),
  ],
  transports: {
    [sepolia.id]: http("https://eth-sepolia.g.alchemy.com/v2/EQAACaHgGN1IrnYVMc8k6"),
    [hardhat.id]: http("http://127.0.0.1:8545"),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
