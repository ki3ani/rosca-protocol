# ROSCA Protocol - Hackathon Build Plan

## Overview
Build a decentralized Rotating Savings and Credit Association (ROSCA) protocol with auction-based payouts and on-chain reputation, using MNEE stablecoin on Ethereum.

**Target:** MNEE Hackathon - Financial Automation Track ($12.5k prize)
**Deadline:** Jan 13, 2026
**Days remaining:** 7

---

## Core Features

### MVP (Must Have)
1. **Create ROSCA** - Define contribution amount, frequency, member count
2. **Join ROSCA** - Stake collateral, become member
3. **Contribute** - Monthly MNEE payments
4. **Auction Payout** - Bid for early payout (novel mechanism)
5. **Reputation System** - On-chain credit score

### Nice to Have
- ROSCA discovery/browsing
- Multiple concurrent ROSCAs per user
- Emergency exit mechanism
- Yield on idle funds

---

## Tech Stack

### Smart Contracts
- **Language:** Solidity 0.8.x
- **Framework:** Hardhat (beginner-friendly)
- **Testing:** Hardhat + Chai
- **Network:** Ethereum Sepolia (testnet)
- **Token:** MNEE (0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF)

### Frontend
- **Framework:** Next.js 14 (App Router)
- **Styling:** Tailwind CSS + shadcn/ui
- **Web3:** wagmi v2 + viem
- **Wallet:** RainbowKit or ConnectKit
- **State:** React Query (via wagmi)

### Infrastructure
- **Contract Deployment:** Hardhat + Etherscan verification
- **Frontend Hosting:** Vercel
- **RPC:** Alchemy or Infura (Sepolia)

---

## Smart Contract Architecture

### Contract 1: ROSCAFactory.sol
```
- createROSCA(params) → deploys new ROSCA instance
- getAllROSCAs() → list all ROSCAs
- getUserROSCAs(address) → user's ROSCAs
```

### Contract 2: ROSCA.sol (per-group instance)
```
State:
- members[] - array of participants
- contributionAmount - MNEE per round
- totalRounds - number of rounds (= member count)
- currentRound - which round we're in
- collateralPercent - required stake (e.g., 20%)
- contributions[round][member] - tracking payments
- payoutReceived[member] - who got payout already
- bids[round][member] - auction bids

Functions:
- join() - stake collateral, become member
- contribute() - pay MNEE for current round
- placeBid(amount) - bid for this round's payout
- claimPayout() - winner claims pot
- completeROSCA() - finalize, return collateral
- slashDefaulter(member) - handle missed payments
```

### Contract 3: ReputationRegistry.sol
```
State:
- reputation[address] - user's score
- completedROSCAs[address] - count
- defaultedROSCAs[address] - count

Functions:
- recordCompletion(address) - +reputation
- recordDefault(address) - -reputation, flag
- getReputation(address) - view score
- getRequiredCollateral(address, amount) - dynamic collateral based on rep
```

---

## Auction Mechanism (Key Innovation)

### How It Works
```
Round starts → Bidding window opens (e.g., 24 hours)
                    ↓
Members who haven't received payout can bid
Bid = "I'll accept X MNEE" (where X ≤ pot size)
                    ↓
Lowest bid wins (most desperate/willing to discount)
                    ↓
Winner gets their bid amount
Surplus (pot - bid) distributed to other members
                    ↓
No bids? → Random selection or rotation order
```

### Example
```
5 members, 100 MNEE contribution each
Round 3 pot = 500 MNEE

Alice bids: 480 MNEE (gives up 20)
Bob bids: 450 MNEE (gives up 50)
Carol: no bid

Bob wins → receives 450 MNEE
Surplus 50 MNEE → split among Alice, Carol, remaining members
```

---

## Reputation System Design

### Scoring
```
Starting score: 0
Complete ROSCA as member: +10 points
Complete as creator: +15 points
Default on payment: -50 points
Late payment (but recovered): -5 points
```

### Collateral Tiers
```
Reputation 0-20: 25% collateral required
Reputation 21-50: 20% collateral required
Reputation 51-100: 15% collateral required
Reputation 100+: 10% collateral required
```

---

## Database/State

All on-chain. No backend database needed.
Frontend reads directly from contracts via RPC.

---

## UX Flow & Pages

### Page 1: Landing/Home
```
┌─────────────────────────────────────────────────┐
│  ROSCA Protocol                                 │
│  Trustless savings circles on Ethereum          │
│                                                 │
│  [Connect Wallet]                               │
│                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ $50,000  │ │ 150+     │ │ 99.2%    │        │
│  │ Saved    │ │ ROSCAs   │ │ Complete │        │
│  └──────────┘ └──────────┘ └──────────┘        │
│                                                 │
│  [Browse ROSCAs]  [Create ROSCA]               │
└─────────────────────────────────────────────────┘
```

### Page 2: Browse ROSCAs
```
┌─────────────────────────────────────────────────┐
│  Available ROSCAs                               │
│  ┌─────────────────────────────────────────┐   │
│  │ 💰 $100/month × 6 members               │   │
│  │ Pot: $600 | Round 2/6 | 4 spots left    │   │
│  │ Creator rep: ⭐ 85                       │   │
│  │ [View Details]                          │   │
│  └─────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────┐   │
│  │ 💰 $50/month × 10 members               │   │
│  │ Pot: $500 | Not started | 7 spots left  │   │
│  │ Creator rep: ⭐ 120                      │   │
│  │ [View Details]                          │   │
│  └─────────────────────────────────────────┘   │
└─────────────────────────────────────────────────┘
```

### Page 3: Create ROSCA
```
┌─────────────────────────────────────────────────┐
│  Create New ROSCA                               │
│                                                 │
│  Contribution Amount                            │
│  ┌─────────────────────────────────────────┐   │
│  │ 100 MNEE                                │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Number of Members                              │
│  ┌─────────────────────────────────────────┐   │
│  │ 5                                       │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Round Duration                                 │
│  ┌─────────────────────────────────────────┐   │
│  │ 30 days                                 │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Your collateral required: 100 MNEE (20%)      │
│                                                 │
│  [Create ROSCA]                                │
└─────────────────────────────────────────────────┘
```

### Page 4: ROSCA Detail / Dashboard
```
┌─────────────────────────────────────────────────┐
│  ROSCA #42 - $100/month × 5 members            │
│                                                 │
│  Round 3 of 5                                   │
│  ████████████░░░░░░░░ 60%                      │
│                                                 │
│  This Round's Pot: 500 MNEE                    │
│  Bidding ends in: 18h 42m                      │
│                                                 │
│  ┌─────────────────────────────────────────┐   │
│  │ Your Status                             │   │
│  │ Contributed: ✅ | Payout received: ❌   │   │
│  │ Your bid: 475 MNEE                      │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Current Bids:                                  │
│  • 0x1234...5678: 480 MNEE                     │
│  • You: 475 MNEE ← Winning!                    │
│  • 0xabcd...ef01: 490 MNEE                     │
│                                                 │
│  [Update Bid]  [Contribute]                    │
│                                                 │
│  Members:                                       │
│  ✅ Alice (⭐85) - Paid | Received round 1     │
│  ✅ Bob (⭐62) - Paid | Received round 2       │
│  ✅ You (⭐45) - Paid | Bidding                │
│  ✅ Carol (⭐90) - Paid | Waiting              │
│  ⏳ Dave (⭐30) - Pending | Waiting            │
└─────────────────────────────────────────────────┘
```

### Page 5: Profile / Reputation
```
┌─────────────────────────────────────────────────┐
│  Your Profile                                   │
│                                                 │
│  Reputation Score: ⭐ 45                        │
│  ████████░░░░░░░░░░░░ Level 2                  │
│                                                 │
│  Stats:                                         │
│  • ROSCAs completed: 3                         │
│  • ROSCAs created: 1                           │
│  • Total saved: 1,500 MNEE                     │
│  • Defaults: 0                                  │
│                                                 │
│  Current Collateral Rate: 20%                  │
│  (Complete 2 more ROSCAs for 15% rate)         │
│                                                 │
│  Active ROSCAs:                                 │
│  • ROSCA #42 - Round 3/5 - $100/mo            │
│  • ROSCA #67 - Round 1/8 - $50/mo             │
└─────────────────────────────────────────────────┘
```

---

## Project Structure

```
rosca-protocol/
├── contracts/
│   ├── ROSCA.sol
│   ├── ROSCAFactory.sol
│   ├── ReputationRegistry.sol
│   └── interfaces/
│       └── IERC20.sol
├── test/
│   ├── ROSCA.test.js
│   ├── ROSCAFactory.test.js
│   └── Reputation.test.js
├── scripts/
│   └── deploy.js
├── hardhat.config.js
├── frontend/
│   ├── app/
│   │   ├── page.tsx (landing)
│   │   ├── browse/page.tsx
│   │   ├── create/page.tsx
│   │   ├── rosca/[id]/page.tsx
│   │   └── profile/page.tsx
│   ├── components/
│   │   ├── ui/ (shadcn components)
│   │   ├── ConnectButton.tsx
│   │   ├── ROSCACard.tsx
│   │   ├── BidForm.tsx
│   │   ├── MemberList.tsx
│   │   └── ReputationBadge.tsx
│   ├── hooks/
│   │   ├── useROSCA.ts
│   │   ├── useReputation.ts
│   │   └── useBidding.ts
│   ├── lib/
│   │   ├── contracts.ts (ABIs, addresses)
│   │   └── wagmi.ts (config)
│   └── package.json
└── README.md
```

---

## 7-Day Build Schedule

### Day 1: Setup + Core Contract
- [ ] Initialize Hardhat project
- [ ] Write ROSCA.sol (basic structure)
- [ ] Write ReputationRegistry.sol
- [ ] Basic tests

### Day 2: Factory + Auction Logic
- [ ] Write ROSCAFactory.sol
- [ ] Implement auction mechanism in ROSCA.sol
- [ ] Collateral + slashing logic
- [ ] More tests

### Day 3: Contract Completion + Deploy
- [ ] Complete all contract functions
- [ ] Full test coverage
- [ ] Deploy to Sepolia
- [ ] Verify on Etherscan

### Day 4: Frontend Setup + Connect
- [ ] Initialize Next.js + shadcn/ui
- [ ] Setup wagmi + wallet connection
- [ ] Landing page
- [ ] Contract integration (read functions)

### Day 5: Frontend Core Pages
- [ ] Browse ROSCAs page
- [ ] Create ROSCA page
- [ ] ROSCA detail page (dashboard)
- [ ] Profile page

### Day 6: Frontend Polish + Transactions
- [ ] All write transactions working
- [ ] Bidding UI
- [ ] Error handling + loading states
- [ ] Mobile responsive

### Day 7: Demo + Submission
- [ ] Deploy frontend to Vercel
- [ ] Create demo video (5 min)
- [ ] Write project description
- [ ] Submit to Devpost

---

## Key Technical Decisions

### 1. One contract per ROSCA vs Single contract
**Decision:** Factory pattern (one contract per ROSCA)
**Why:** Cleaner isolation, easier to reason about, standard pattern

### 2. Bidding mechanism
**Decision:** Open bids (real-time, visible to all)
**Why:** Simpler to build, members can compete, more engaging UX

### 3. Time handling
**Decision:** Use block.timestamp for round deadlines
**Why:** Simple, sufficient for demo purposes

### 4. Collateral token
**Decision:** Same as contribution (MNEE)
**Why:** Simpler, no multi-token complexity

---

## Default Handling (Grace Period + Slash)

```
Contribution deadline hits
         ↓
Member hasn't paid?
         ↓
48-hour grace period starts
         ↓
Still no payment after grace period?
         ↓
Collateral slashed to cover contribution
         ↓
Member marked as defaulted (reputation hit)
         ↓
If collateral insufficient → member kicked, remaining members split loss
```

---

## Testnet Setup Guide

### Step 1: Get Sepolia ETH (for gas)
1. Go to https://sepoliafaucet.com/ or https://www.alchemy.com/faucets/ethereum-sepolia
2. Enter your wallet address
3. Receive free Sepolia ETH (need ~0.1 ETH for testing)

### Step 2: MNEE on Testnet
**Option A:** Check if MNEE has Sepolia deployment
- Check https://mnee.io or their docs for testnet contract address
- If available, may have a faucet

**Option B:** Deploy Mock MNEE (recommended for hackathon)
- We'll deploy our own MockMNEE.sol (standard ERC20)
- Mint unlimited test tokens
- For demo, we explain "using mock MNEE for testnet demo"
- Judges understand this is standard practice

### Step 3: Setup Alchemy/Infura
1. Create free account at https://www.alchemy.com/
2. Create new app → Select Ethereum Sepolia
3. Copy API key for use in hardhat.config.js

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Contract bugs | Extensive testing, simple logic |
| Time crunch | MVP first, polish later |
| Sepolia MNEE | Deploy MockMNEE for testing |
| Wallet UX friction | Clear instructions, good error messages |

---

## Demo Script (5 min video)

1. **Intro (30s):** Problem statement - unbanked, trust issues
2. **Show app (30s):** Landing page, explain concept
3. **Create ROSCA (1m):** Walk through creation flow
4. **Join + Contribute (1m):** Show member joining, contributing
5. **Auction (1m):** Show bidding, explain surplus distribution
6. **Reputation (30s):** Show how score works
7. **Impact pitch (30s):** "Credit for the unbanked" narrative

---

## Success Criteria

- [ ] Working smart contracts on Sepolia
- [ ] Full user flow working in frontend
- [ ] Clean, professional UI
- [ ] Compelling demo video
- [ ] Clear documentation

---

## Decisions Made

- **Bidding:** Open bids (real-time, visible)
- **Defaults:** 48h grace period, then collateral slashed
- **Testnet:** Deploy MockMNEE for testing
- **ROSCA sizes:** 3-12 members (reasonable for demo)
- **Round duration:** Configurable, default 30 days (use shorter for demo)
