# ROSCA Protocol — Judge Demo (1 command)

This project can be run locally in a way that’s easy to verify and aligns with the hackathon requirement to use the **official MNEE ERC-20 on Ethereum mainnet** (`0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF`).

We run a local **Anvil fork of Ethereum mainnet**, deploy the ROSCA protocol contracts to the fork, seed realistic activity, then start the Next.js app.

## Prerequisites

- Node.js + npm
- Foundry (for `anvil`)
- A Mainnet RPC URL (Alchemy / Infura / QuickNode)

Install Foundry:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

## Run (one command)

From repo root:

```bash
export MAINNET_RPC_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"

bash demo.sh
```

This will:
1) start an Anvil fork of Ethereum mainnet
2) compile contracts into `build/*`
3) deploy protocol contracts to the fork
4) seed realistic circles + members
5) start the frontend at http://localhost:3000

## Notes

- If you stop the dev server, the script will also stop Anvil.
- If you see startup issues, check the Anvil log: `/tmp/rosca-anvil.log`.
