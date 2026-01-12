# ROSCA Protocol

**Trustless Rotating Savings Circles on Ethereum**

> Bringing the world's oldest savings tradition to DeFi - now with smart contracts, auctions, and on-chain reputation.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-blue)](https://soliditylang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)

---

## 🚀 Quick Start (For Judges)

### Live Demo (Vercel / Sepolia)

- Live Demo URL: `https://frontend-ten-wine-6qk1zrdndu.vercel.app`

This deployment runs on **Sepolia** and uses a **MockMNEE** ERC-20 for testing (there is no official MNEE deployment on testnets).

### Local Demo (Recommended for judging)

Run the full end-to-end demo (fork + deploy + seed + frontend) with one command:

```bash
bash demo.sh
```

This uses an **Anvil fork of Ethereum mainnet** for realism, but deploys a **MockMNEE** locally and mints tokens to demo accounts for deterministic joins/contributions/bids.

Open http://localhost:3000

See [DEMO_VIDEO_GUIDE.md](DEMO_VIDEO_GUIDE.md) for the recording flow and narration.

---

## What is ROSCA?

A **Rotating Savings and Credit Association (ROSCA)** is a traditional group savings system used by billions worldwide:

- **Chama** (Kenya) | **Susu** (West Africa) | **Tandas** (Mexico) | **Hui** (China)

**How it works:** A group contributes regularly, and each round one member receives the entire pot. By the end, everyone has received the pot once.

**The problem:** Traditional ROSCAs rely on trust. If someone takes the pot and disappears, others lose money.

**Our solution:** Smart contracts make ROSCAs **trustless** with collateral, automated enforcement, and on-chain reputation.

---

## Features

### Core Mechanics

| Feature | Description |
|---------|-------------|
| **Create ROSCA** | Set contribution amount, member count (3-12), round duration |
| **Join with Collateral** | Deposit 10-25% collateral based on your reputation |
| **Monthly Contributions** | Automated tracking with grace periods |
| **Auction Payouts** | Bid lower to receive payout earlier - surplus shared with others |
| **Reputation System** | Build on-chain credit score, reduce future collateral |

### How Collateral Works

```
New User (0-20 rep)    → 25% collateral required
Regular (21-50 rep)    → 20% collateral
Trusted (51-100 rep)   → 15% collateral
Veteran (100+ rep)     → 10% collateral
```

If you miss a payment, your collateral covers it automatically. Complete ROSCAs to build reputation!

### How Auctions Work

```
Pot Size: $500 (5 members × $100)

Member A bids: $480 (wants $480, gives up $20)
Member B bids: $450 (wants $450, gives up $50)  ← WINS
Member C bids: $500 (wants full pot)

Result:
- Member B receives $450
- $50 surplus split among remaining members ($12.50 each)
```

Lower bids = earlier access to funds. Higher patience = bonus surplus payments!

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Smart Contracts** | Solidity 0.8.24, Hardhat |
| **Token** | MNEE (mainnet) + MockMNEE (Sepolia + demos) |
| **Frontend** | Next.js 16, TypeScript, Tailwind CSS v4 |
| **Wallet** | wagmi v2, MetaMask |
| **AI Features** | AWS Bedrock (Claude 3 Haiku) |
| **Demo Environment** | Anvil fork of Ethereum mainnet |

---

## Smart Contracts

### MNEE Token (Hackathon Requirement)

| Network | Contract Address |
|---------|-----------------|
| **Ethereum Mainnet** | `0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF` |

This is the official MNEE ERC-20 stablecoin required by the hackathon.

- **Production target:** Ethereum mainnet uses the official MNEE address above.
- **Sepolia + local demos:** we use **MockMNEE** because there is no official MNEE deployment on testnets, and demo accounts on a fork do not hold real MNEE.

### Protocol Contracts

| Contract | Purpose |
|----------|---------|
| `ROSCA.sol` | Core savings circle logic (join, contribute, bid, settle) |
| `ROSCAFactory.sol` | Creates & tracks all ROSCA circles |
| `ReputationRegistry.sol` | On-chain credit scores for collateral discounts |

### Deployment Options

| Environment | Command | Notes |
|-------------|---------|-------|
| **Anvil Fork (Demo)** | `bash demo.sh` | Forks mainnet + deploys MockMNEE locally + seeds full lifecycle |
| **Sepolia Testnet** | `node scripts/deploy.js` | Deploys MockMNEE + protocol contracts |
| **Ethereum Mainnet** | Update RPC & deploy | Production with real MNEE |

---

## Quick Start (Development)

### Prerequisites

- Node.js 18+
- MetaMask wallet
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (for Anvil)
- Ethereum mainnet RPC URL (free from [Alchemy](https://alchemy.com) or [Infura](https://infura.io))

### Option A: Anvil Fork (Recommended)

```bash
# Clone & install
git clone https://github.com/ki3ani/rosca-protocol.git
cd rosca-protocol
npm install

# One-command demo (fork + deploy + seed + frontend)
export MAINNET_RPC_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"
bash demo.sh
```

### Option B: Sepolia Testnet

```bash
# Setup environment
cp .env.example .env
# Edit .env with your SEPOLIA_RPC_URL and PRIVATE_KEY

# Deploy to Sepolia
node scripts/deploy.js

# Run frontend
cd frontend
npm install
npm run dev
```

### Connect Wallet

**For Anvil Fork:**
1. Add network to MetaMask: RPC `http://127.0.0.1:8545`, Chain ID `1`
2. Import test account: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`

**For Sepolia:**
1. Switch MetaMask to Sepolia network
2. Get test ETH from a faucet
3. Mint test tokens in the app (Profile → Mint Test Tokens)

---

## User Flow

```
┌─────────────────────────────────────────────────────────────┐
│                      USER JOURNEY                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. CONNECT WALLET                                          │
│     └── MetaMask on Sepolia                                 │
│                                                             │
│  2. GET TEST TOKENS                                         │
│     └── Profile → Mint Test Tokens                          │
│                                                             │
│  3. CREATE OR JOIN ROSCA                                    │
│     ├── Create: Set amount, members, duration               │
│     └── Join: Browse → Select → Deposit collateral          │
│                                                             │
│  4. CONTRIBUTE EACH ROUND                                   │
│     └── ROSCA page → Contribute button                      │
│                                                             │
│  5. BID FOR PAYOUT                                          │
│     └── Enter bid amount → Lower = wins sooner              │
│                                                             │
│  6. RECEIVE PAYOUT                                          │
│     └── Automatic when round settles                        │
│                                                             │
│  7. COMPLETE & BUILD REPUTATION                             │
│     └── Collateral returned + reputation increased          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
rosca-protocol/
├── contracts/
│   ├── ROSCA.sol              # Core ROSCA logic
│   ├── ROSCAFactory.sol       # Factory for creating ROSCAs
│   ├── ReputationRegistry.sol # On-chain reputation
│   └── MockMNEE.sol           # Test stablecoin
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js pages
│   │   ├── components/        # UI components
│   │   ├── hooks/             # Contract hooks
│   │   └── lib/               # Utilities & ABIs
│   └── package.json
├── scripts/
│   └── deploy.js              # Deployment script
├── build/                     # Compiled contracts
└── README.md
```

---

## Why ROSCA Protocol?

### For the Unbanked

- No credit checks required
- Build reputation from zero
- Access lump sums without traditional banks

### For Communities

- Trustless group savings
- Transparent treasury management
- Automated enforcement

### For DeFi Users

- Novel savings mechanism
- Auction-based returns
- Composable with other protocols

---

## Hackathon Submission

**MNEE Hackathon: Programmable Money for Agents, Commerce, and Automated Finance**

### Track: Best Programmable Finance & Automation

ROSCA Protocol demonstrates programmable money through:

| Feature | How It Works |
|---------|--------------|
| **Automated Escrow** | Collateral locked/released by smart contract |
| **Scheduled Settlements** | Rounds progress automatically based on time |
| **Dynamic Pricing** | Auction mechanism for payout priority |
| **Reputation-Based Terms** | Collateral adjusts to user history (25% → 10%) |
| **AI-Powered Discovery** | Claude 3 helps users find matching circles |

### Use of MNEE

In production, all financial operations use the official MNEE stablecoin (`0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF`).

For Sepolia and the local fork demo, we use **MockMNEE** (same ERC-20 interface/flows) because there is no official MNEE testnet deployment.

Financial operations covered:

- ✅ Collateral deposits
- ✅ Round contributions  
- ✅ Payout distributions
- ✅ Surplus sharing
- ✅ Bid amounts

### AI Features

| Feature | Description |
|---------|-------------|
| **Circle Finder** | Natural language search for matching circles |
| **Bid Assistant** | AI recommends optimal bid strategy |
| **Risk Scoring** | Analyzes circle health and member reliability |

> AI powered by AWS Bedrock (Claude 3 Haiku). Falls back gracefully without credentials.

---

## Future Roadmap

- [ ] Yield generation on idle collateral (Aave integration)
- [ ] Private ROSCAs with invite codes
- [ ] Mobile app (React Native)
- [ ] Cross-chain deployment (Base, Arbitrum)
- [ ] AI agent autonomous participation
- [ ] Fiat on/off ramps

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---
