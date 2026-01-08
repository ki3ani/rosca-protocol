# ROSCA Protocol

**Trustless Rotating Savings Circles on Ethereum**

> Bringing the world's oldest savings tradition to DeFi - now with smart contracts, auctions, and on-chain reputation.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-blue)](https://soliditylang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)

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
| **Token** | MNEE Stablecoin (ERC-20) |
| **Frontend** | Next.js 16, TypeScript, Tailwind CSS |
| **Wallet** | wagmi, MetaMask |
| **Network** | Ethereum Sepolia (testnet) |

---

## Smart Contracts

### Testnet (Sepolia) - Demo Environment

| Contract | Address (Sepolia) | Description |
|----------|-------------------|-------------|
| `MockMNEE` | `0x51CE39df3fd071F411cA107d4adb428F2A688E2b` | Test stablecoin (mintable for testing) |
| `ReputationRegistry` | `0x19b4B1D19C2900dBf6Ef5035F1a34Ba32A9FCB34` | On-chain credit scores |
| `ROSCAFactory` | `0xD53725051cd36656966f024f239f9222A7Ba03aB` | Creates & tracks ROSCAs |

### Mainnet Configuration

For production deployment with the official MNEE stablecoin:

| Contract | Address (Ethereum Mainnet) |
|----------|---------------------------|
| `MNEE` | `0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF` |

**To switch to mainnet:**

1. Update `frontend/src/lib/contracts.ts`:
   ```typescript
   export const addresses = {
     MockMNEE: '0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF', // MNEE Mainnet
     // ... other contracts deployed to mainnet
   };
   ```

2. Update `frontend/scripts/config.ts` (for simulator):
   ```typescript
   contracts: {
     MockMNEE: '0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF',
     // ...
   },
   ```

3. Remove the "Mint Test Tokens" buttons from UI (mainnet MNEE cannot be minted)

4. Deploy `ReputationRegistry` and `ROSCAFactory` to Ethereum mainnet

> **Note:** This demo uses a MockMNEE contract on Sepolia testnet for easy testing. The architecture is production-ready and designed to work with the official MNEE ERC-20 token on Ethereum mainnet.

---

## Quick Start

### Prerequisites

- Node.js 20+
- MetaMask wallet
- Sepolia ETH (for gas)

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/rosca-protocol.git
cd rosca-protocol

# Install contract dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
```

### 2. Environment Setup

```bash
# In root directory
cp .env.example .env

# Add your keys:
# SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
# PRIVATE_KEY=your_wallet_private_key
```

### 3. Run Frontend

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 4. Get Test Tokens

1. Connect MetaMask (Sepolia network)
2. Go to Profile page
3. Click "Mint Test Tokens" to get 10,000 MNEE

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

- **Automated escrow** - Collateral locked and released by smart contract
- **Scheduled settlements** - Rounds progress automatically
- **Dynamic pricing** - Auction mechanism for payout priority
- **Reputation-based terms** - Collateral adjusts to user history

### Use of MNEE

All financial operations use MNEE stablecoin:
- Collateral deposits
- Monthly contributions
- Payout distributions
- Surplus sharing

---

## Future Roadmap

- [ ] Yield generation on idle collateral (Aave integration)
- [ ] Private ROSCAs with invite codes
- [ ] Mobile app (React Native)
- [ ] Cross-chain deployment
- [ ] AI agent participation

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Links

- **Live Demo:** [Coming Soon]
- **Demo Video:** [Coming Soon]
- **Devpost:** [Coming Soon]

---

Built with care for the MNEE Hackathon 2026
