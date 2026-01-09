# 🎯 ROSCA Protocol - Demo Guide for Judges

This guide explains how to run the ROSCA demo locally using an **Anvil fork of Ethereum mainnet**.

> **Hackathon Compliance**: This demo uses the **real MNEE ERC-20 contract** at `0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF` on Ethereum mainnet (via fork), meeting the hackathon requirement.

---

## Prerequisites

- **Node.js** 18+ and npm
- **Foundry** (for Anvil) - [Install here](https://book.getfoundry.sh/getting-started/installation)
- **Ethereum mainnet RPC URL** (Infura/Alchemy free tier works)

### Quick Foundry Install
```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

---

## 🚀 Quick Start (3 Commands)

### 1️⃣ Start Local Fork
```bash
# Replace with your mainnet RPC URL
export MAINNET_RPC_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"

anvil --fork-url $MAINNET_RPC_URL --chain-id 1 --auto-impersonate
```
Leave this terminal running.

### 2️⃣ Deploy Contracts to Fork
In a new terminal:
```bash
cd rosca-protocol
npm install
node scripts/deploy-fork.js
```

### 3️⃣ Seed Demo Data & Run Frontend
```bash
cd frontend
npm install
npm run seed:demo
cp .env.demo .env.local
npm run dev
```

Open http://localhost:3000 🎉

---

## 🔗 Connecting Your Wallet

1. Open MetaMask
2. Add a custom network:
   - **Network Name**: Anvil Fork
   - **RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `1`
   - **Currency**: ETH

3. Import one of Anvil's test accounts (each has 10,000 ETH):
   ```
   Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   Address: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
   ```

---

## 📁 Project Structure

```
rosca-protocol/
├── contracts/           # Solidity smart contracts
│   ├── ROSCA.sol       # Main savings circle contract
│   ├── ROSCAFactory.sol # Factory for creating circles
│   └── ReputationRegistry.sol
├── frontend/            # Next.js frontend
│   ├── src/app/        # Pages (browse, create, profile)
│   ├── src/components/ # UI + AI components
│   └── src/hooks/      # Contract interaction hooks
└── scripts/
    ├── deploy-fork.js  # Deploy to Anvil fork
    └── deploy.js       # Deploy to Sepolia/mainnet
```

---

## ✨ Key Features to Demo

### 1. **Browse Circles** (`/browse`)
- "Circle Finder" wizard helps users find matching circles
- AI-powered recommendations (when AWS credentials provided)
- Filter by goal, amount, timeframe

### 2. **Create a Circle** (`/create`)
- Step-by-step wizard with presets (School, Rent, Business)
- Live preview panel showing pot size and timeline
- Collateral calculation based on reputation tier

### 3. **Join & Participate** (`/rosca/[address]`)
- View circle details and member list
- Join with collateral deposit
- Contribute each round
- Place bids during bidding phase

### 4. **Profile Dashboard** (`/profile`)
- View your circles and reputation score
- "Next Actions" section for pending tasks
- Tier progression visualization

---

## 🔧 Configuration

### Environment Variables

The deploy script auto-generates `frontend/.env.demo`:

```bash
# Demo mode (Anvil fork)
NEXT_PUBLIC_CHAIN_MODE=demo
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545

# Real MNEE mainnet contract
NEXT_PUBLIC_MNEE_ADDRESS=0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF

# Deployed contracts (filled by deploy-fork.js)
NEXT_PUBLIC_REPUTATION_ADDRESS=0x...
NEXT_PUBLIC_FACTORY_ADDRESS=0x...
```

### For AI Features (Optional)
Add to `.env.local`:
```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
```

---

## 🏁 Deploying to Ethereum Mainnet

To deploy for production:

1. Set environment variables:
   ```bash
   export MAINNET_RPC_URL="https://..."
   export PRIVATE_KEY="0x..."
   ```

2. Deploy:
   ```bash
   # Update scripts/deploy.js to use mainnet network
   npx hardhat run scripts/deploy.js --network mainnet
   ```

3. Update frontend `.env.local` with deployed addresses

The app will use the same MNEE contract address since it's already on mainnet.

---

## 📝 Notes for Judges

- **MNEE Integration**: The app uses the official MNEE contract on mainnet (via fork). No mock tokens.
- **AI Features**: Bid assistant and risk scoring use AWS Bedrock (Claude). Falls back gracefully without credentials.
- **On-chain Reputation**: Users build reputation through successful circle participation.
- **Collateral System**: Higher reputation = lower collateral requirements (25% → 10%).

---

## 🐛 Troubleshooting

**"MNEE token not found"**
- Make sure you're forking mainnet, not a testnet

**"Nonce too high" errors**
- Reset your MetaMask account: Settings → Advanced → Clear activity tab data

**Anvil stops responding**
- Restart Anvil with the fork command

**No circles showing**
- Run `npm run seed:demo` to generate test data

---

Built for the **MNEE Hackathon 2026** 🏆
