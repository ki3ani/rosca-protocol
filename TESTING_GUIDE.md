# ROSCA Protocol - Testing Guide

Complete guide to testing and using the ROSCA Protocol application.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Setup](#setup)
3. [Running the App](#running-the-app)
4. [Connecting Your Wallet](#connecting-your-wallet)
5. [Getting Test Tokens](#getting-test-tokens)
6. [Creating a Savings Circle](#creating-a-savings-circle)
7. [Joining a Circle](#joining-a-circle)
8. [Contributing to Rounds](#contributing-to-rounds)
9. [Placing Bids](#placing-bids)
10. [Using the Bot Simulator](#using-the-bot-simulator)
11. [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before testing, ensure you have:

- **Node.js 20+** installed
- **MetaMask** browser extension
- **Sepolia ETH** for gas fees (get from [Sepolia Faucet](https://sepoliafaucet.com/))

---

## Setup

### 1. Clone and Install

```bash
# Clone the repository
git clone https://github.com/yourusername/rosca-protocol.git
cd rosca-protocol

# Install frontend dependencies
cd frontend
npm install
```

### 2. Environment Configuration (Optional)

Create a `.env.local` file in the frontend directory if you need custom RPC:

```bash
NEXT_PUBLIC_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
```

---

## Running the App

### Development Mode

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm run start
```

---

## Connecting Your Wallet

### Step 1: Configure MetaMask for Sepolia

1. Open MetaMask
2. Click the network dropdown (top left)
3. Select **"Sepolia test network"**
   - If not visible, go to Settings > Advanced > Show test networks

### Step 2: Connect to the App

1. Visit [http://localhost:3000](http://localhost:3000)
2. Click **"Connect Wallet"** button in the header
3. Select MetaMask from the modal
4. Approve the connection in MetaMask

### Step 3: Get Sepolia ETH

You need Sepolia ETH for gas fees:

1. Copy your wallet address from MetaMask
2. Visit [https://sepoliafaucet.com/](https://sepoliafaucet.com/)
3. Paste your address and request ETH
4. Wait for the transaction (usually 30 seconds)

---

## Getting Test Tokens

The app uses **MockMNEE** tokens on Sepolia testnet. You can mint unlimited test tokens.

### Option A: From Profile Page

1. Go to **Profile** page (click your address in header)
2. Click **"Get Test Tokens"** button
3. Confirm the transaction in MetaMask
4. Wait for confirmation (~15 seconds)
5. Your balance will update to show 10,000 MNEE

### Option B: From Create Page

1. Go to **Create** page
2. If you don't have enough balance, a yellow box appears
3. Click **"Get Test Tokens"**
4. Confirm in MetaMask

### Option C: From ROSCA Detail Page

1. Browse and click on any ROSCA
2. If joining requires more tokens than you have
3. Click **"Get Test Tokens"** button
4. Confirm in MetaMask

---

## Creating a Savings Circle

### Step 1: Navigate to Create

Click **"Create Circle"** from the home page or navigation.

### Step 2: Configure Your Circle

| Field | Description | Example |
|-------|-------------|---------|
| **Contribution per Round** | Amount each member pays per round | $100 MNEE |
| **Number of Members** | Total participants (3-12) | 5 |
| **Round Duration** | Days per round | 7 days |

### Step 3: Review Preview

The preview card shows:
- Total pot size (contribution × members)
- Required collateral based on your reputation tier
- Total duration of the circle

### Step 4: Create

1. Click **"Approve & Create"** (first time) or **"Create Circle"**
2. **Transaction 1:** Approve MNEE spending (if needed)
3. **Transaction 2:** Create the ROSCA contract
4. Wait for confirmation
5. You'll see "Circle Created" with a link to view it

### Step 5: Join Your Circle

After creating, you need to join as the first member:
1. Click **"View Circle"**
2. Click **"Join Circle"**
3. Confirm the collateral deposit in MetaMask

---

## Joining a Circle

### Step 1: Browse Available Circles

1. Go to **Browse** page
2. Look for circles with status **"Pending"** (waiting for members)
3. Check the details:
   - Contribution amount
   - Members needed
   - Round duration

### Step 2: View Circle Details

Click on a circle card to see:
- Current members
- Collateral required (based on your reputation)
- Your MNEE balance

### Step 3: Join

1. Ensure you have enough MNEE for collateral
2. Click **"Join Circle"** or **"Approve & Join"**
3. Confirm the transaction
4. You're now a member!

### Collateral Requirements

Your required collateral depends on your reputation:

| Reputation | Tier | Collateral Rate |
|------------|------|-----------------|
| 0-20 | Newcomer | 25% of pot |
| 21-50 | Member | 20% of pot |
| 51-100 | Trusted | 15% of pot |
| 100+ | Veteran | 10% of pot |

Example: 5-member circle with $100 contribution = $500 pot
- Newcomer collateral: $125 (25%)
- Veteran collateral: $50 (10%)

---

## Contributing to Rounds

Once a ROSCA is **Active** (all members joined), rounds begin.

### Step 1: Check Round Status

Go to your ROSCA page to see:
- Current round number
- Round phase (Contributing or Bidding)
- Time remaining

### Step 2: Make Your Contribution

1. During the **Contributing** phase
2. Click **"Contribute $X"** button
3. Confirm in MetaMask
4. Your status will show "Contributed: Yes"

### Important Notes

- You must contribute each round
- Missing contributions uses your collateral automatically
- Contribute before the deadline to avoid penalties

---

## Placing Bids

After all members contribute, the **Bidding** phase begins.

### How Bidding Works

- **Lower bid = higher priority** for payout
- The lowest bidder wins the pot for that round
- The difference (pot - winning bid) is shared among others

### Step 1: Check Eligibility

You can bid if:
- You're a member
- You've contributed this round
- You haven't received a payout yet

### Step 2: Place Your Bid

1. Enter your bid amount (in MNEE)
2. See the preview:
   - "You receive: $X" (your bid amount)
   - "Others share: $Y" (pot minus your bid)
3. Click **"Place Bid"**
4. Confirm in MetaMask

### Bidding Strategy

| Strategy | Bid | Result |
|----------|-----|--------|
| **Need money now** | Low bid ($400 on $500 pot) | Win early, give up $100 |
| **Can wait** | High bid ($500 full pot) | Win later, get full amount + surplus |
| **Balanced** | Medium bid ($450) | Moderate priority |

---

## Using the Bot Simulator

The simulator creates fake users to test the full ROSCA flow.

### Step 1: Generate Bot Wallets

```bash
cd frontend
npm run sim:wallets
```

This creates 5 bot wallets (Alice, Bob, Charlie, Diana, Eve) saved to `.bot-wallets.json`.

### Step 2: Fund the Bots

First, send Sepolia ETH to Alice's address (shown in output).

Then distribute to other bots:
```bash
npm run sim:fund
```

### Step 3: Seed Test Data

Create ROSCAs with bot members:
```bash
npm run sim:seed
```

This will:
- Mint MNEE tokens for all bots
- Create 3 ROSCAs with different configurations
- Have bots join the ROSCAs

### Step 4: Check Status

```bash
npm run sim:status
```

Shows:
- Bot wallet balances
- Active ROSCAs
- Member counts

### Step 5: Run Live Simulation (Optional)

```bash
npm run sim:live
```

Bots will automatically:
- Contribute to rounds
- Place random bids
- Interact with ROSCAs

---

## Testing Checklist

### Basic Flow

- [ ] Connect MetaMask on Sepolia
- [ ] Mint test MNEE tokens
- [ ] Create a new ROSCA
- [ ] Join the ROSCA as creator
- [ ] View ROSCA on Browse page

### Multi-User Testing (with Simulator)

- [ ] Generate bot wallets
- [ ] Fund bots with Sepolia ETH
- [ ] Seed ROSCAs with bot members
- [ ] Contribute as a human user
- [ ] Place bids and observe auction

### Full Cycle Test

- [ ] Create 3-member ROSCA with short duration
- [ ] All members join (you + 2 bots)
- [ ] Round 1: Everyone contributes, bids placed
- [ ] Verify winner receives payout
- [ ] Repeat for all rounds
- [ ] Verify collateral returned at end

---

## Troubleshooting

### "Insufficient Balance" Error

**Cause:** Not enough MNEE tokens

**Solution:**
1. Go to Profile page
2. Click "Get Test Tokens"
3. Wait for transaction confirmation

### "Transaction Failed" in MetaMask

**Cause:** Usually gas issues or contract revert

**Solutions:**
- Ensure you have Sepolia ETH for gas
- Check you're on Sepolia network
- Try increasing gas limit in MetaMask

### Wallet Won't Connect

**Solutions:**
1. Refresh the page
2. Disconnect/reconnect in MetaMask
3. Clear browser cache
4. Try a different browser

### ROSCA Not Starting

**Cause:** Not all members have joined

**Solution:** Wait for all member slots to fill, or use the simulator to add bot members.

### Bids Not Working

**Cause:** Not in bidding phase or already received payout

**Check:**
- Round is in "Bidding" phase
- You contributed this round
- You haven't received payout yet

### Simulator Errors

**"Insufficient funds for gas"**
```bash
# Fund Alice with more Sepolia ETH, then:
npm run sim:fund
```

**"Round duration too short"**
- The contract requires minimum 1 day rounds
- This is already configured in the simulator

---

## Contract Addresses (Sepolia)

| Contract | Address |
|----------|---------|
| MockMNEE | `0x51CE39df3fd071F411cA107d4adb428F2A688E2b` |
| ReputationRegistry | `0x19b4B1D19C2900dBf6Ef5035F1a34Ba32A9FCB34` |
| ROSCAFactory | `0xD53725051cd36656966f024f239f9222A7Ba03aB` |

---

## Support

If you encounter issues:
1. Check the browser console for errors
2. Verify you're on Sepolia network
3. Ensure you have both Sepolia ETH and MNEE tokens

---

Happy Testing!
