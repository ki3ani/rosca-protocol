# ROSCA Protocol — Demo Video Guide

**Target:** ≤ 5 minutes  
**Format:** screen recording + voiceover  
**Rule safety:** **no background music**, don’t show/overlay copyrighted logos/brands you don’t own, don’t show private keys.

This guide assumes you will record the **local Anvil mainnet fork** (fast, realistic, controllable) and mention the **Vercel Sepolia link** as the “click-to-try” version.

---

## 0) One-time setup (before recording day)

### A) Get a Mainnet RPC URL for forking
You need an Ethereum **mainnet** RPC endpoint (Alchemy/Infura/QuickNode).

**Option 1 (recommended): put it in `.env` (local only, never commit)**
Create/update:

```bash
# in repo root
# .env (DO NOT COMMIT)
MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
```

**Option 2: export it in the terminal each time**
```bash
export MAINNET_RPC_URL='https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY'
```

---

## 1) “Fresh start” checklist (do this every recording attempt)

### Step 1 — Reset everything
```bash
cd /home/kenneth-kimani/rosca-protocol
npm run demo:clean
```

### Step 2 — Start fork + deploy + seed + start frontend
```bash
cd /home/kenneth-kimani/rosca-protocol

# If you used Option 2:
# export MAINNET_RPC_URL='https://...'

bash demo.sh
```

You should see:
- Anvil fork running at `http://127.0.0.1:8545` (Chain ID **1**)
- Frontend running at `http://localhost:3000`
- Seeder output showing circles created + joins/contributions/bids/settlements (depending on the stage you run)

### Step 3 — (Optional) Jump to a stage for a specific scene
In a **new terminal**:
```bash
cd /home/kenneth-kimani/rosca-protocol/frontend

npm run demo:stage -- created
# later:
npm run demo:stage -- mid-round
npm run demo:stage -- bidding
npm run demo:stage -- payout
npm run demo:stage -- completed
```

> If you’re already seeded by `demo.sh`, you can still use `demo:stage` to “rewind/fast-forward the story” for clean shots.

---

## 2) MetaMask setup (don’t show secrets)

### Network (required)
- **RPC:** `http://127.0.0.1:8545`
- **Chain ID:** `1`
- **Currency symbol:** ETH

### Accounts (for multi-user scenes)
Anvil prints test accounts/keys when it starts and also writes them to:
- `/tmp/rosca-anvil.log`

**Do not show private keys on screen.**  
For recording, just say “I’m switching to another Anvil account” (keep the key import off-camera or done beforehand).

---

## 3) What to record (tight 5-minute script)

### Scene 1 — Hook (0:00–0:20)  **Stage:** `created`
**Show:** Browse page with many circles.

**Say:**
> “This is ROSCA Protocol: trustless rotating savings circles on Ethereum. For this video I’m running a local Anvil mainnet fork so we can show the full lifecycle quickly.”

**On-screen goal:** lots of realistic circles + parameters.

---

### Scene 2 — Prove it’s real / on-chain (0:20–0:45)  **Stage:** `created`
**Show:** Click into a circle detail page.
- Show the ROSCA circle contract address / factory address if visible.
- Optional: open devtools console only if it clearly shows addresses (don’t waste time).

**Say:**
> “All state is on-chain: members, contributions, bids, and payouts. This fork uses the real MNEE mainnet contract address, and our Factory/Reputation contracts deployed on the fork.”

---

### Scene 3 — Create a circle (0:45–1:30)  **Stage:** `created`
**Actions:**
1. Go to `/create`
2. Create “Video Demo Circle”
3. Confirm MetaMask tx
4. Show the circle appears and opens

**Say:**
> “Create a circle by choosing the contribution amount, member limit, and round duration. The contract enforces rules and tracks membership.”

**Tip:** keep inputs small and consistent so it’s easy to explain.

---

### Scene 4 — Join + contribute (1:30–2:20)  **Stage:** `mid-round`
Run:
```bash
cd /home/kenneth-kimani/rosca-protocol/frontend
npm run demo:stage -- mid-round
```

**Actions:**
- Switch MetaMask account (already imported).
- Join a circle (tx)
- Make a contribution (tx)
- Point at who has/hasn’t contributed.

**Say:**
> “Members join with collateral logic tied to reputation. Each round, contributions are tracked transparently, and you can see who has paid.”

---

### Scene 5 — Bidding + AI assistant (2:20–3:25)  **Stage:** `bidding`
Run:
```bash
npm run demo:stage -- bidding
```

**Actions:**
- Open the bidding UI.
- Open AI Bid Assistant.
- Ask for a recommendation and place a bid.

**Say:**
> “Members can bid for earlier payout. The AI assistant uses the current circle state to suggest a bid strategy.”

**Tip:** keep the AI prompt short; don’t wait too long for the response.

---

### Scene 6 — Settlement + payout proof (3:25–4:10)  **Stage:** `payout`
Run:
```bash
npm run demo:stage -- payout
```

**Actions:**
- Show a settled round
- Show winner + payout amount
- Open the transaction hash (local explorer UI if you have one, or show on-screen receipt in wallet)

**Say:**
> “Settlement is on-chain: a winner is selected and the pot is paid out. This is verifiable via transaction receipts and contract state.”

---

### Scene 7 — Reputation + history (4:10–4:40)  **Stage:** `completed`
Run:
```bash
npm run demo:stage -- completed
```

**Actions:**
- Go to Profile
- Show reputation tier/score
- Show any history view: completed circles, past rounds, contribution history

**Say:**
> “Reputation reflects payment history, reducing collateral requirements over time and helping users assess risk.”

---

### Scene 8 — Close + live link (4:40–5:00)
**Show:** GitHub repo + Vercel link (briefly)

**Say:**
> “For judges, there’s also a live hosted demo on Sepolia with a mock token faucet for zero setup. The production configuration swaps to the real MNEE contract via environment config.”

---

## 4) Stage reference (what each stage is good for)

| Stage | What you should see | Best for |
|------|----------------------|----------|
| `created` | many circles exist | browsing + discovery + create flow |
| `mid-round` | memberships + partial contributions | contribution UX + “who paid” indicators |
| `bidding` | bids present / bidding enabled | AI bid assistant + auction behavior |
| `payout` | a round settled | winner selection + payout proof |
| `completed` | multiple rounds/history | reputation + analytics + “it’s real” |

---

## 5) Recording checklist (don’t skip)

- [ ] Incognito window / clean browser profile (no popups)
- [ ] MetaMask already connected to localhost fork
- [ ] 2 accounts imported **before recording**
- [ ] No private keys visible on screen
- [ ] No music
- [ ] 1080p or higher
- [ ] Keep cursor visible + pause 1–2 seconds on important screens

---

## Troubleshooting

### “Nothing shows” / empty state
- Confirm `bash demo.sh` completed successfully
- Confirm frontend is using `.env.local` and pointing to `http://127.0.0.1:8545`

### Stage command fails
```bash
cd /home/kenneth-kimani/rosca-protocol
ls -la deployment-fork.json
```

### MetaMask is on the wrong network
- Switch to Localhost 8545 (Chain ID 1)
- Refresh the page

---

## Submission links (fill in)
- Live Demo (Vercel / Sepolia): <YOUR_VERCEL_URL>
- Video (YouTube/Vimeo): <YOUR_VIDEO_URL>
- GitHub: https://github.com/ki3ani/rosca-protocol
- Built with: Ethereum, MNEE, Solidity, Next.js, AWS Bedrock