# ROSCA Protocol - User Acceptance Testing Guide

A comprehensive guide to test all functionality of the ROSCA Protocol dApp.

## Prerequisites

Before testing, ensure you have:

- [ ] MetaMask browser extension installed
- [ ] MetaMask connected to **Sepolia Testnet**
- [ ] Sepolia ETH for gas fees (get from [Sepolia Faucet](https://sepoliafaucet.com/))
- [ ] MNEE test tokens (if applicable)
- [ ] Frontend running locally (`npm run dev`) or deployed URL

---

## Test Cases

### 1. Wallet Connection

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 1.1 | Connect wallet | Click "Connect Wallet" button in navbar | MetaMask popup appears, wallet connects, address displayed |
| 1.2 | Disconnect wallet | Click "Disconnect" button | Wallet disconnects, "Connect Wallet" button reappears |
| 1.3 | Persist connection | Refresh page while connected | Wallet remains connected |
| 1.4 | Wrong network | Connect while on wrong network | Should show network warning or prompt to switch |

---

### 2. Home Page (`/`)

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 2.1 | Page loads | Navigate to home page | Hero section with animations loads properly |
| 2.2 | Stats display | View stats section | Shows total ROSCAs, total value locked, active members |
| 2.3 | Navigation links | Click "Browse Circles" / "Create Circle" | Navigates to respective pages |
| 2.4 | Responsive design | Resize browser window | Layout adapts to mobile/tablet/desktop |

---

### 3. Browse Page (`/browse`)

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 3.1 | Load ROSCAs | Navigate to Browse page | All existing ROSCAs displayed as cards |
| 3.2 | Empty state | View page with no ROSCAs | Shows "No circles yet" message with create CTA |
| 3.3 | ROSCA card info | View any ROSCA card | Shows: contribution amount, pot size, member count, round info, status |
| 3.4 | Filter - All | Click "All" filter tab | Shows all ROSCAs |
| 3.5 | Filter - Open | Click "Open" filter tab | Shows only Pending (state=0) ROSCAs |
| 3.6 | Filter - Active | Click "Active" filter tab | Shows only Active (state=1) ROSCAs |
| 3.7 | Member badge | View ROSCA you're a member of | Shows "Member" badge on card |
| 3.8 | Join button | View ROSCA you can join | Shows "Join Circle" button (teal) |
| 3.9 | View details | Click on any ROSCA card | Navigates to ROSCA detail page |
| 3.10 | Urgency indicator | View ROSCA with 1-2 spots left | Shows "Hurry! Only X spots left!" warning |

---

### 4. Create ROSCA Page (`/create`)

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 4.1 | Page loads | Navigate to Create page | Form with all fields displayed |
| 4.2 | Not connected | View page without wallet connected | Shows "Connect wallet to create" message |
| 4.3 | Input validation - empty | Submit with empty fields | Shows validation errors |
| 4.4 | Input validation - min values | Enter contribution < 1 | Shows minimum value error |
| 4.5 | Live preview | Fill in form fields | Preview card updates in real-time |
| 4.6 | Create ROSCA | Fill valid values, click "Create Circle" | MetaMask popup, transaction submitted |
| 4.7 | Success state | After successful creation | Shows confetti animation, success message |
| 4.8 | Transaction pending | During transaction | Shows loading state |
| 4.9 | Transaction error | If transaction fails | Shows error message |

**Test Values:**
- Contribution Amount: 10 MNEE
- Max Members: 5
- Total Rounds: 5
- Round Duration: 86400 (1 day in seconds)

---

### 5. ROSCA Detail Page (`/rosca/[address]`)

#### 5.1 Basic Info

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 5.1.1 | Page loads | Navigate to ROSCA detail | Shows all ROSCA information |
| 5.1.2 | Status badge | View status | Correct badge (Open/Active/Completed/Cancelled) |
| 5.1.3 | Progress display | View progress ring/bar | Shows current round / total rounds |
| 5.1.4 | Pot amount | View pot value | Shows current pot in MNEE |
| 5.1.5 | Member list | View members section | Shows all current members |

#### 5.2 Join ROSCA

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 5.2.1 | Join available | View Open ROSCA as non-member | "Join Circle" button visible |
| 5.2.2 | Join ROSCA | Click "Join Circle" | MetaMask popup, transaction submitted |
| 5.2.3 | Join success | After joining | Member badge appears, join button disappears |
| 5.2.4 | Already member | View ROSCA you're in | No join button, shows member badge |
| 5.2.5 | ROSCA full | View full ROSCA | Join button disabled or hidden |

#### 5.3 Contribute

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 5.3.1 | Contribute available | View Active ROSCA as member | "Contribute" button visible |
| 5.3.2 | Make contribution | Click "Contribute" | MetaMask popup for approval + contribution |
| 5.3.3 | Contribution success | After contributing | Contribution status updated |
| 5.3.4 | Already contributed | View after contributing this round | Button shows "Already Contributed" |
| 5.3.5 | Not member | View as non-member | No contribute button |

#### 5.4 Bidding

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 5.4.1 | Bid section visible | View Active ROSCA | Shows bidding section |
| 5.4.2 | Current bid display | View bidding info | Shows current highest bid, minimum bid |
| 5.4.3 | Place bid | Enter valid bid amount, submit | MetaMask popup, transaction submitted |
| 5.4.4 | Bid validation | Enter bid below minimum | Shows validation error |
| 5.4.5 | Bid success | After successful bid | Bid amount updates, your bid shown |
| 5.4.6 | Already won | View round you've already won | Cannot bid again |

#### 5.5 Round Resolution

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 5.5.1 | Round ready | All members contributed, round ended | "Resolve Round" button visible (for anyone) |
| 5.5.2 | Resolve round | Click "Resolve Round" | Transaction submitted, winner determined |
| 5.5.3 | Winner display | After resolution | Shows winner address and amount won |

---

### 6. Profile Page (`/profile`)

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 6.1 | Page loads | Navigate to Profile | Shows user profile information |
| 6.2 | Not connected | View without wallet | Shows "Connect wallet to view profile" |
| 6.3 | Reputation score | View reputation section | Shows current reputation points |
| 6.4 | Reputation tier | View tier badge | Shows correct tier (Newcomer/Saver/Expert/Veteran) |
| 6.5 | Tier progress | View progress bar | Shows progress to next tier |
| 6.6 | My ROSCAs | View "My Circles" section | Lists all ROSCAs user is member of |
| 6.7 | ROSCA navigation | Click on a ROSCA card | Navigates to ROSCA detail page |
| 6.8 | Achievements | View achievements section | Shows earned/locked achievements |
| 6.9 | Stats display | View stats | Shows completed rounds, total saved, etc. |

**Reputation Tiers:**
- Newcomer: 0-9 points
- Saver: 10-49 points
- Expert: 50-99 points
- Veteran: 100+ points

---

### 7. Navigation & Layout

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 7.1 | Navbar links | Click each nav link | Navigates to correct page |
| 7.2 | Logo click | Click logo/brand | Navigates to home |
| 7.3 | Active link | View current page | Correct nav link highlighted |
| 7.4 | Mobile menu | View on mobile, click hamburger | Mobile menu opens |
| 7.5 | Footer links | Click footer links | Navigate correctly |

---

### 8. Error Handling

| # | Test Case | Steps | Expected Result |
|---|-----------|-------|-----------------|
| 8.1 | Invalid ROSCA address | Navigate to `/rosca/invalid-address` | Shows error or 404 page |
| 8.2 | Transaction rejected | Reject MetaMask transaction | Shows "Transaction rejected" message |
| 8.3 | Insufficient funds | Try action without enough ETH/MNEE | Shows insufficient funds error |
| 8.4 | Network issues | Disconnect internet during load | Shows loading/error state gracefully |

---

### 9. Full User Flow Test

Complete end-to-end flow:

1. [ ] **Connect Wallet** - Connect MetaMask on Sepolia
2. [ ] **Check Profile** - View empty profile (new user)
3. [ ] **Browse Circles** - View available ROSCAs
4. [ ] **Create Circle** - Create new ROSCA with test values
5. [ ] **View Created** - See your ROSCA in browse page
6. [ ] **Join Circle** - Have another wallet join your ROSCA
7. [ ] **Start Circle** - Once full, ROSCA becomes Active
8. [ ] **Contribute** - Make contribution for round 1
9. [ ] **Place Bid** - Place a bid on the pot
10. [ ] **Resolve Round** - After round ends, resolve it
11. [ ] **Check Reputation** - View updated reputation on profile
12. [ ] **Complete ROSCA** - Continue until all rounds complete

---

## Test Checklist Summary

### Core Functionality
- [ ] Wallet connection/disconnection
- [ ] Browse existing ROSCAs
- [ ] Create new ROSCA
- [ ] Join ROSCA
- [ ] Contribute to round
- [ ] Place bid
- [ ] Resolve round
- [ ] View profile & reputation

### UI/UX
- [ ] Animations load smoothly
- [ ] No console errors
- [ ] Responsive on mobile/tablet/desktop
- [ ] Loading states display correctly
- [ ] Error messages are clear
- [ ] Success feedback (confetti, etc.)

### Edge Cases
- [ ] Empty states handled
- [ ] Transaction failures handled
- [ ] Invalid data handled
- [ ] Network switching handled

---

## Known Issues / Notes

_Document any known issues or workarounds here during testing_

1. ...
2. ...
3. ...

---

## Test Results

| Tester | Date | Browser | Wallet | Pass/Fail | Notes |
|--------|------|---------|--------|-----------|-------|
| | | | | | |

---

## Reporting Bugs

When reporting bugs, include:
1. Steps to reproduce
2. Expected behavior
3. Actual behavior
4. Browser & wallet version
5. Console errors (if any)
6. Screenshots/recordings
