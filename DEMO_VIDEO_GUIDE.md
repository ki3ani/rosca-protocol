# ROSCA Protocol - Demo Video Script





**Duration:** 5 minutes
**Format:** Screen recording with voiceover
**Tools:** OBS Studio / Loom for recording, CapCut for editing**Tools:** OBS Studio / Loom for recording, CapCut for editing


---

## Pre-Recording Checklist

- [ ] Anvil fork running (`bash demo.sh` from repo root)
- [ ] Frontend running at http://localhost:3000
- [ ] Demo prep completed (`npm run prep:demo`)
- [ ] MetaMask connected to localhost:8545 (Chain ID: 1)
- [ ] Wallet: `0x534a9d48656D78462a9459c6cAb44aaDA83f67eF`
- [ ] Browser zoomed to 90-100% for clarity
- [ ] Close unnecessary tabs/notifications

---

## Video Structure

### INTRO (0:00 - 0:30)

**Screen:** Landing page (http://localhost:3000)

**Narration:**
> "Introducing ROSCA Protocol - a decentralized savings circle platform powered by AI. Built for the MNEE Hackathon, this dApp brings traditional rotating savings groups to the blockchain, making them transparent, trustless, and intelligent."

**Visual Cues:**
- Show the animated landing page
- Highlight "Powered by MNEE"
- Show key stats (Total Circles, Value Locked)

---

### SCENE 1: WALLET CONNECTION (0:30 - 1:00)

**Screen:** Click "Connect Wallet" button

**Narration:**
> "Let's connect our wallet. ROSCA Protocol works with MetaMask on Ethereum. Once connected, we can browse circles, join savings groups, and leverage AI-powered recommendations."

**Actions:**
1. Click "Connect Wallet" in navbar
2. MetaMask popup appears
3. Approve connection
4. Show wallet address in navbar
5. Navigate to Profile briefly to show empty state

**Visual Cues:**
- Zoom on Connect button
- Show successful connection
- Brief flash of Profile page

---

### SCENE 2: AI CIRCLE FINDER (1:00 - 2:00) ⭐ AI FEATURE #1

**Screen:** Browse page (http://localhost:3000/browse)

**Narration:**
> "Here's where AI comes in. Instead of manually searching through dozens of circles, our AI Circle Finder helps you find the perfect match. Let me show you."

**Actions:**
1. Show the Browse page with 50+ circles
2. Click on "Find Your Circle" section
3. **Step 1:** Select goal - Click "School Fees"
4. **Step 2:** Enter amount "$500", timeframe "4 weeks"
5. **Step 3:** Select group size "Medium", risk "Medium"
6. Click "Find Matches" button
7. Show AI loading animation
8. Display AI recommendations with match scores

**Narration (during AI results):**
> "The AI analyzes all available circles against my savings goal, considering contribution amounts, group sizes, and my reputation. It found 3 circles with over 80% match - perfect for my school fees savings goal."

**Visual Cues:**
- Highlight the step-by-step wizard
- Zoom on "Find Matches" button
- Show match percentage badges (85% match, etc.)
- Highlight AI reasoning text

---

### SCENE 3: JOINING A CIRCLE (2:00 - 2:30)

**Screen:** Browse page → Circle detail

**Narration:**
> "Let me join one of the recommended circles. The process is simple - just click Join, approve the transaction, and I'm in."

**Actions:**
1. Click "Join Circle" on a recommended circle
2. Or navigate to any open circle
3. Click "Join Circle" button
4. MetaMask popup - approve transaction
5. Show success toast notification
6. Show "Member" badge appear

**Visual Cues:**
- Highlight Join button
- Show MetaMask transaction
- Zoom on success toast
- Show member badge

---

### SCENE 4: YOUR ACTIVE CIRCLE (2:30 - 3:00)

**Screen:** Your circle (http://localhost:3000/rosca/0x604A918955d7436a08f17Af7D56d97E1fA6E1bFB)

**Narration:**
> "Now let's look at a circle I created. It has 5 members and is currently active. The other 4 members have already contributed this round - now it's my turn."

**Actions:**
1. Navigate to your demo circle
2. Show the status banner (ACTIVE - green/blue)
3. Show member list (5 members)
4. Show "4 of 5 contributed" progress
5. Point out the contribution amount and pot size

**Visual Cues:**
- Highlight ACTIVE status banner
- Show member avatars
- Highlight contribution progress
- Show pot amount

---

### SCENE 5: CONTRIBUTING (3:00 - 3:15)

**Screen:** Circle detail page - Contribute action

**Narration:**
> "Contributing is one click. The smart contract handles the MNEE transfer automatically."

**Actions:**
1. Click "Contribute" button
2. MetaMask popup - approve MNEE + transaction
3. Show loading toast "Processing contribution..."
4. Show success toast "Contribution successful!"
5. Status updates to show you contributed

**Visual Cues:**
- Zoom on Contribute button
- Show transaction confirmations
- Highlight success feedback

---

### SCENE 6: AI BID ASSISTANT (3:15 - 4:00) ⭐ AI FEATURE #2

**Screen:** Circle detail page - Bidding section

**Narration:**
> "Now here's the most powerful AI feature - the Bid Assistant. In ROSCA, members bid to receive the pot early. But how much should you bid? The AI analyzes on-chain data to give you a personalized recommendation."

**Actions:**
1. Scroll to bidding section
2. Click "AI Bid Assistant" or expand the assistant panel
3. **Optional:** Type a reason "I need money for urgent rent payment"
4. Click "Get Recommendation"
5. Show AI thinking animation
6. Display AI recommendation with:
   - Suggested bid amount
   - Confidence level
   - Detailed reasoning

**Narration (reading AI response):**
> "The AI suggests I bid $18.75 - that's 75% of the pot. It explains: 'Based on your reputation score of 45, this being round 1 of 5, and your stated urgency, a moderately aggressive bid gives you good odds of winning while preserving some surplus for later rounds.'"

**Actions (continued):**
7. Enter the suggested bid amount
8. Click "Place Bid"
9. Confirm transaction
10. Show success toast

**Visual Cues:**
- Highlight AI Assistant panel
- Show the thinking/loading animation
- Zoom on recommendation card
- Highlight confidence meter
- Show reasoning text

---

### SCENE 7: PROFILE & AI RISK SCORE (4:00 - 4:30) ⭐ AI FEATURE #3

**Screen:** Profile page (http://localhost:3000/profile)

**Narration:**
> "Finally, let's check our profile. The AI Risk Scoring system analyzes your on-chain history to calculate a personalized collateral recommendation."

**Actions:**
1. Navigate to Profile page
2. Show reputation score and tier
3. Show "My Circles" with active memberships
4. Scroll to AI Risk Score section
5. Show the risk analysis card with:
   - Suggested collateral percentage
   - Risk factors
   - Historical analysis

**Narration (reading risk score):**
> "My risk score shows I'm a reliable participant. The AI recommends only 15% collateral instead of the standard 25% - saving me money while still protecting the circle. This is calculated from my completed ROSCAs, on-time payments, and overall reputation."

**Visual Cues:**
- Highlight reputation tier badge
- Show circles list
- Zoom on AI Risk Score card
- Highlight personalized percentage

---

### SCENE 8: CREATE A CIRCLE (4:30 - 4:50)

**Screen:** Create page (http://localhost:3000/create)

**Narration:**
> "Anyone can create their own savings circle. Set the contribution amount, number of members, round duration, and you're live on the blockchain."

**Actions:**
1. Navigate to Create page
2. Fill in form quickly:
   - Contribution: $50
   - Members: 6
   - Rounds: 6
   - Duration: 1 week
3. Show live preview card updating
4. (Optional) Click Create to show the flow

**Visual Cues:**
- Show form fields
- Highlight live preview
- Show the preview card updating in real-time

---

### OUTRO (4:50 - 5:00)

**Screen:** Landing page or split screen of features

**Narration:**
> "ROSCA Protocol - bringing AI-powered intelligence to decentralized savings. Built with Next.js, Wagmi, and AWS Bedrock Claude. Deployed on Ethereum using MNEE stablecoin. Thank you for watching."

**Visual Cues:**
- Show tech stack logos (optional)
- Display GitHub/Live URL
- End card with project name

---

## Key Talking Points for CapCut AI

### AI Features to Emphasize:

1. **AI Circle Finder** (Browse Page)
   - Natural language savings goals
   - Smart matching algorithm
   - Match percentage scores
   - Personalized recommendations

2. **AI Bid Assistant** (Circle Detail)
   - On-chain data analysis
   - User context awareness
   - Strategic bid recommendations
   - Confidence levels and reasoning

3. **AI Risk Scoring** (Profile Page)
   - Reputation analysis
   - Dynamic collateral calculation
   - Historical behavior assessment
   - Personalized risk profile

### Technical Highlights:

- **Blockchain:** Ethereum (MNEE Stablecoin)
- **AI:** AWS Bedrock with Claude
- **Frontend:** Next.js 16, React 19, Tailwind CSS
- **Web3:** Wagmi, Viem
- **Smart Contracts:** Solidity, Hardhat

### Value Propositions:

- Trustless savings groups
- Transparent on-chain transactions
- AI-powered decision making
- No intermediaries or fees
- Global accessibility
- Privacy-preserving (wallet-only identity)

---

## B-Roll Suggestions

| Timestamp | B-Roll Idea |
|-----------|-------------|
| 0:00-0:30 | Animated graphics of savings/money flow |
| 1:00-2:00 | Close-up of AI wizard steps |
| 3:15-4:00 | Split screen: AI thinking + bid form |
| 4:00-4:30 | Zoom transitions between stats |
| 4:50-5:00 | Tech stack logos, GitHub stars |

---

## Captions/Text Overlays

| Timestamp | Text Overlay |
|-----------|--------------|
| 0:05 | "ROSCA Protocol" |
| 0:15 | "Decentralized Savings Circles + AI" |
| 1:10 | "🤖 AI Feature #1: Circle Finder" |
| 3:20 | "🤖 AI Feature #2: Bid Assistant" |
| 4:05 | "🤖 AI Feature #3: Risk Scoring" |
| 4:55 | "Built for MNEE Hackathon 2026" |

---

## Audio Notes

- Background music: Upbeat, tech/innovation style (low volume)
- Voiceover: Clear, professional, moderate pace
- Sound effects: Subtle clicks for button presses, success chimes for transactions

---

## Export Settings

- Resolution: 1920x1080 (1080p)
- Frame rate: 30 or 60 fps
- Format: MP4 (H.264)
- Audio: AAC, 256kbps

---

## Quick Reference URLs

```
Landing:    http://localhost:3000
Browse:     http://localhost:3000/browse
Profile:    http://localhost:3000/profile
Create:     http://localhost:3000/create
Your Circle: http://localhost:3000/rosca/0x604A918955d7436a08f17Af7D56d97E1fA6E1bFB
```

---

## Wallet Info

```
Address: 0x534a9d48656D78462a9459c6cAb44aaDA83f67eF
Network: Localhost:8545 (Mainnet Fork)
Chain ID: 1
Balance: 10 ETH + 100,000 MNEE
```
