#!/usr/bin/env npx ts-node
// @ts-nocheck
/**
 * ROSCA Demo Seeder - Full Lifecycle Simulation for Hackathon Demo
 * 
 * Creates circles with human-like names, realistic amounts, and proper lifecycle events.
 * Designed for Anvil fork of Ethereum mainnet.
 * 
 * FEATURES:
 * - Funding bots with MNEE (via storage manipulation)
 * - Bots joining circles
 * - Starting circles when full
 * - Contributions, bids, payouts simulation
 * - Time-warping to progress through rounds
 * 
 * Usage:
 *   npm run seed:demo
 */

import dotenv from "dotenv";
import path from "path";

// Load .env.local explicitly
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  formatUnits,
  type Address,
  type Hex,
  decodeEventLog,
  keccak256,
  encodePacked,
  toHex,
  pad,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import * as fs from "fs";
import * as path from "path";

// ============ Configuration ============

// Load deployment addresses from deployment-fork.json (preferred) or env
function loadDeploymentAddresses(): { factory: Address; mnee: Address } {
  const deploymentPath = path.resolve(__dirname, "../../deployment-fork.json");
  if (fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
    return {
      factory: deployment.contracts.ROSCAFactory as Address,
      mnee: deployment.contracts.MNEE as Address,
    };
  }
  // Fallback to env vars
  return {
    factory: process.env.NEXT_PUBLIC_FACTORY_ADDRESS as Address,
    mnee: (process.env.NEXT_PUBLIC_MNEE_ADDRESS || "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF") as Address,
  };
}

const deployedAddresses = loadDeploymentAddresses();

const CONFIG = {
  RPC_URL: process.env.FORK_RPC_URL || "http://127.0.0.1:8545",
  
  // Contract addresses (loaded from deployment-fork.json first, then env)
  FACTORY_ADDRESS: deployedAddresses.factory,
  MNEE_ADDRESS: deployedAddresses.mnee,
  
  // Seeding parameters (reduced for faster full simulation)
  NUM_CIRCLES: Number(process.env.SEED_CIRCLES || 8),
  NUM_USERS: Number(process.env.SEED_USERS || 10),
  SEED: Number(process.env.SEED || 2026),
  
  // Simulation flags
  SIMULATE_JOINS: true,
  SIMULATE_START: true,
  SIMULATE_CONTRIBUTIONS: true,
  SIMULATE_BIDS: true,
  SIMULATE_PAYOUTS: true,
  
  // Delays between operations (ms) - set to 0 for max speed
  TX_DELAY: Number(process.env.TX_DELAY || 50),
};

// ============ Realistic Data ============

interface CircleTemplate {
  category: string;
  names: string[];
  descriptions: string[];
  tags: string[];
  contributions: string[];
  memberRange: [number, number];
  roundDays: number[];
}

const CIRCLE_TEMPLATES: CircleTemplate[] = [
  {
    category: "education",
    names: [
      "School Fees Circle", "Tuition Boost", "Semester Saver", "Education Fund",
      "College Prep Group", "Study Abroad Savings", "Book & Supplies Circle",
    ],
    descriptions: [
      "A rotating savings circle for term fees, uniforms, and books. Members contribute every round so one member can cover school costs without taking on high-interest debt.",
      "Help your family afford education expenses through community savings. Each round, one member receives the pot to pay tuition or buy supplies.",
      "Students and parents saving together for semester costs. Predictable contributions, transparent payouts, zero interest.",
    ],
    tags: ["education", "school-fees", "tuition", "students", "family"],
    contributions: ["50", "75", "100", "150", "200"],
    memberRange: [3, 5],
    roundDays: [1, 2],
  },
  {
    category: "housing",
    names: [
      "Rent Relief Circle", "Housing Helper", "Monthly Rent Saver", "Apartment Fund",
      "Home Down Payment", "Landlord's Friend", "Roommate Savings",
    ],
    descriptions: [
      "A community rent support circle. Members contribute weekly and the payout rotates to help one member cover rent on time. Great for roommates and neighbors.",
      "Save for housing expenses together. Whether it's rent, deposit, or home repairs, this circle helps you plan for housing costs.",
      "Join neighbors saving for monthly rent. When it's your turn, you get the pot to pay your landlord without scrambling for cash.",
    ],
    tags: ["housing", "rent", "deposit", "apartment", "monthly"],
    contributions: ["100", "150", "200", "250", "300"],
    memberRange: [3, 4],
    roundDays: [1, 2],
  },
  {
    category: "business",
    names: [
      "Small Biz Boost", "Startup Saver", "Inventory Circle", "Business Capital",
      "Entrepreneur Fund", "Side Hustle Savings", "Vendor Collective",
    ],
    descriptions: [
      "For small business owners who need predictable inventory cashflow. Contribute each round and bid when you urgently need the payout for stock or supplier payments.",
      "Entrepreneurs saving together for business capital. Use the pot for equipment, inventory, marketing, or any business expense.",
      "A collective for vendors and small traders to pool savings and access lump sums for restocking or expansion.",
    ],
    tags: ["business", "inventory", "entrepreneur", "capital", "small-business"],
    contributions: ["200", "300", "500"],
    memberRange: [3, 5],
    roundDays: [1, 2],
  },
  {
    category: "emergency",
    names: [
      "Emergency Fund", "Rainy Day Circle", "Safety Net Group", "Crisis Savings",
      "Family Security", "Health Emergency Fund", "Unexpected Expenses",
    ],
    descriptions: [
      "Emergency medical buffer. Smaller contributions, faster rounds, designed for quick access when unexpected health bills hit.",
      "A safety net for unexpected expenses. Low contributions make it accessible, and fast rounds mean you can get help quickly.",
      "Family emergency savings circle. When life throws curveballs, this circle helps you handle unexpected costs without debt.",
    ],
    tags: ["emergency", "medical", "safety-net", "crisis", "health"],
    contributions: ["25", "50", "75", "100"],
    memberRange: [3, 5],
    roundDays: [1],
  },
  {
    category: "events",
    names: [
      "Wedding Savings", "Birthday Fund", "Holiday Gift Circle", "Vacation Saver",
      "Anniversary Celebration", "Party Planning", "Travel Together",
    ],
    descriptions: [
      "Save for life's celebrations! Whether it's a wedding, birthday party, or holiday gifts, this circle helps you plan without breaking the bank.",
      "Planning a vacation or special trip? Join others saving for travel and take turns funding your adventures.",
      "A fun way to save for parties and celebrations. Contribute a little each round, and when it's your turn, throw the event you've been dreaming of.",
    ],
    tags: ["events", "wedding", "vacation", "travel", "celebration"],
    contributions: ["50", "100", "150", "200"],
    memberRange: [3, 5],
    roundDays: [1, 2],
  },
  {
    category: "community",
    names: [
      "Neighborhood Fund", "Church Savings", "Community Project", "Village Circle",
      "Youth Group Saver", "Women's Collective", "Men's Support Circle",
    ],
    descriptions: [
      "A neighborhood savings circle where community members help each other achieve financial goals through collective saving.",
      "A trusted circle for community members to save together. Great for churches, clubs, or neighborhood groups.",
      "Youth and young adults saving together for personal goals. Low barriers to entry, high trust, and community support.",
    ],
    tags: ["community", "neighborhood", "church", "collective", "support"],
    contributions: ["20", "30", "50", "75"],
    memberRange: [4, 6],
    roundDays: [1, 2],
  },
];

const USER_NAMES = [
  "Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry",
  "Ivy", "Jack", "Kate", "Leo", "Mia", "Noah", "Olivia", "Paul",
  "Quinn", "Rose", "Sam", "Tina",
];

// ============ ABIs ============

const FACTORY_ABI = [
  {
    inputs: [
      { name: "contributionAmount", type: "uint256" },
      { name: "maxMembers", type: "uint256" },
      { name: "roundDuration", type: "uint256" },
      { name: "gracePeriod", type: "uint256" },
    ],
    name: "createROSCA",
    outputs: [{ name: "roscaAddress", type: "address" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "roscaAddress", type: "address" },
      { indexed: true, name: "creator", type: "address" },
      { indexed: false, name: "contributionAmount", type: "uint256" },
      { indexed: false, name: "maxMembers", type: "uint256" },
      { indexed: false, name: "roundDuration", type: "uint256" },
    ],
    name: "ROSCACreated",
    type: "event",
  },
  {
    inputs: [],
    name: "getAllROSCAs",
    outputs: [{ name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const ROSCA_ABI = [
  { inputs: [], name: "join", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "contribute", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "startROSCA", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "bidAmount", type: "uint256" }], name: "placeBid", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "settleRound", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "advanceToBidding", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "endGracePeriod", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "isMember", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "creator", outputs: [{ name: "", type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "contributionAmount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "currentRound", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "state", outputs: [{ name: "", type: "uint8" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "memberCount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "maxMembers", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  {
    inputs: [],
    name: "getROSCAInfo",
    outputs: [
      { name: "_state", type: "uint8" },
      { name: "_currentRound", type: "uint256" },
      { name: "_totalRounds", type: "uint256" },
      { name: "_memberCount", type: "uint256" },
      { name: "_maxMembers", type: "uint256" },
      { name: "_contributionAmount", type: "uint256" },
      { name: "_potentialPot", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getCurrentRound",
    outputs: [
      {
        components: [
          { name: "state", type: "uint8" },
          { name: "startTime", type: "uint256" },
          { name: "contributionDeadline", type: "uint256" },
          { name: "biddingDeadline", type: "uint256" },
          { name: "graceDeadline", type: "uint256" },
          { name: "potAmount", type: "uint256" },
          { name: "winner", type: "address" },
          { name: "winningBid", type: "uint256" },
          { name: "surplus", type: "uint256" },
        ],
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllMembers",
    outputs: [
      {
        components: [
          { name: "addr", type: "address" },
          { name: "collateralDeposited", type: "uint256" },
          { name: "hasReceivedPayout", type: "bool" },
          { name: "isActive", type: "bool" },
        ],
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  { inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], name: "hasContributed", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
] as const;

const ERC20_ABI = [
  { inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], name: "approve", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "account", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "decimals", outputs: [{ name: "", type: "uint8" }], stateMutability: "view", type: "function" },
] as const;

// ============ Seeded Random ============

function seededRng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 0xffffffff;
  };
}

function pick<T>(arr: readonly T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length)];
}

function pickRange(min: number, max: number, rnd: () => number): number {
  return Math.floor(min + rnd() * (max - min + 1));
}

// ============ Anvil Helpers ============

async function setERC20Balance(
  rpcUrl: string,
  tokenAddress: Address,
  account: Address,
  amount: bigint,
  balanceSlot: number = 0
): Promise<void> {
  // Calculate storage slot for balances[account]
  // For mapping(address => uint256), slot = keccak256(abi.encode(account, mappingSlot))
  const slot = keccak256(
    encodePacked(
      ["address", "uint256"],
      [account, BigInt(balanceSlot)]
    )
  );
  
  const value = pad(toHex(amount), { size: 32 });
  
  await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "anvil_setStorageAt",
      params: [tokenAddress, slot, value],
    }),
  });
}

async function advanceTime(rpcUrl: string, seconds: number): Promise<void> {
  await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "evm_increaseTime",
      params: [seconds],
    }),
  });
  
  await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "evm_mine",
      params: [],
    }),
  });
}

// ============ Main Seeder ============

interface CircleMetadata {
  address: Address;
  name: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  contribution: string;
  members: number;
  roundDays: number;
  creator: string;
  createdAt: string;
  stage?: string;
}

interface CreatedCircle {
  address: Address;
  name: string;
  contribution: bigint;
  maxMembers: number;
  creatorIdx: number;
}

async function main() {
  console.log("╔════════════════════════════════════════════╗");
  console.log("║   ROSCA Demo Seeder (Full Simulation)      ║");
  console.log("╚════════════════════════════════════════════╝\n");

  // Load deployment addresses if not in env
  if (!CONFIG.FACTORY_ADDRESS) {
    const deploymentPath = path.join(__dirname, "..", "..", "deployment-fork.json");
    if (fs.existsSync(deploymentPath)) {
      const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
      CONFIG.FACTORY_ADDRESS = deployment.contracts.ROSCAFactory as Address;
      console.log("✓ Loaded factory address from deployment-fork.json");
    } else {
      console.error("✗ No factory address! Run deploy-fork.js first or set NEXT_PUBLIC_FACTORY_ADDRESS");
      process.exit(1);
    }
  }

  console.log("\nConfig:");
  console.log("  RPC:", CONFIG.RPC_URL);
  console.log("  Factory:", CONFIG.FACTORY_ADDRESS);
  console.log("  MNEE:", CONFIG.MNEE_ADDRESS);
  console.log("  Circles:", CONFIG.NUM_CIRCLES);
  console.log("  Users:", CONFIG.NUM_USERS);
  console.log("  Seed:", CONFIG.SEED);
  console.log();

  const rnd = seededRng(CONFIG.SEED);

  // Create a modified mainnet chain for the fork
  const forkChain = {
    ...mainnet,
    id: 1,
    rpcUrls: {
      default: { http: [CONFIG.RPC_URL] },
    },
  };

  const publicClient = createPublicClient({
    chain: forkChain,
    transport: http(CONFIG.RPC_URL),
  });

  // Anvil's default accounts (pre-funded with 10000 ETH each)
  const ANVIL_PRIVATE_KEYS: Hex[] = [
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
    "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
    "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
    "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
    "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e",
    "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
    "0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97",
    "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6",
  ];

  const accounts = ANVIL_PRIVATE_KEYS.slice(0, Math.min(CONFIG.NUM_USERS, ANVIL_PRIVATE_KEYS.length))
    .map(pk => privateKeyToAccount(pk));

  const wallets = accounts.map(account =>
    createWalletClient({
      account,
      chain: forkChain,
      transport: http(CONFIG.RPC_URL),
    })
  );

  console.log(`Using ${wallets.length} bot accounts\n`);

  // Check MNEE decimals
  let decimals: number;
  try {
    decimals = await publicClient.readContract({
      address: CONFIG.MNEE_ADDRESS,
      abi: ERC20_ABI,
      functionName: "decimals",
    }) as number;
  } catch {
    decimals = 18;
  }
  console.log(`MNEE decimals: ${decimals}\n`);

  // Accounts should already have MNEE from deploy-fork.js
  // Verify balances
  console.log("▶ Step 1: Verifying MNEE balances...\n");
  
  for (let i = 0; i < accounts.length; i++) {
    const addr = accounts[i].address;
    const balance = await publicClient.readContract({
      address: CONFIG.MNEE_ADDRESS,
      abi: ERC20_ABI,
      functionName: "balanceOf",
      args: [addr],
    }) as bigint;
    
    if (balance > 0n) {
      console.log(`  ✓ ${USER_NAMES[i] || `User${i}`}: ${formatUnits(balance, decimals)} MNEE`);
    } else {
      console.log(`  ✗ ${USER_NAMES[i] || `User${i}`}: No MNEE balance - run deploy-fork.js first`);
    }
  }
  console.log();

  // ============ STEP 2: Create circles ============
  console.log("▶ Step 2: Creating circles...\n");

  const circleMetadata: CircleMetadata[] = [];
  const createdCircles: CreatedCircle[] = [];
  const stats = { created: 0, joined: 0, contributions: 0, bids: 0, payouts: 0, failed: 0 };

  for (let i = 0; i < CONFIG.NUM_CIRCLES; i++) {
    const template = pick(CIRCLE_TEMPLATES, rnd);
    const name = pick(template.names, rnd);
    const contributionStr = pick(template.contributions, rnd);
    const maxMembers = pickRange(template.memberRange[0], template.memberRange[1], rnd);
    const roundDays = pick(template.roundDays, rnd);
    const creatorIdx = i % wallets.length;
    const creator = wallets[creatorIdx];
    const creatorName = USER_NAMES[creatorIdx] || `User${creatorIdx}`;

    const contribution = parseUnits(contributionStr, decimals);
    // Use hours for demo (faster than days) for time-warping
    const roundDuration = BigInt(roundDays * 60 * 60); // hours instead of days
    const gracePeriod = BigInt(30 * 60); // 30 minutes grace

    try {
      // Approve MNEE spending
      const approveAmount = parseUnits("100000000", decimals);
      
      const approveHash = await creator.writeContract({
        address: CONFIG.MNEE_ADDRESS,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [CONFIG.FACTORY_ADDRESS, approveAmount],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveHash });

      // Create circle
      const createHash = await creator.writeContract({
        address: CONFIG.FACTORY_ADDRESS,
        abi: FACTORY_ABI,
        functionName: "createROSCA",
        args: [contribution, BigInt(maxMembers), roundDuration, gracePeriod],
      });
      
      const receipt = await publicClient.waitForTransactionReceipt({ hash: createHash });

      // Extract circle address from event
      let circleAddress: Address | null = null;
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: FACTORY_ABI,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName === "ROSCACreated") {
            circleAddress = (decoded.args as any).roscaAddress;
            break;
          }
        } catch {}
      }

      if (!circleAddress) {
        stats.failed++;
        continue;
      }

      stats.created++;
      
      createdCircles.push({
        address: circleAddress,
        name,
        contribution,
        maxMembers,
        creatorIdx,
      });

      // Pick a description and build metadata
      const description = pick(template.descriptions, rnd);
      const title = name;

      circleMetadata.push({
        address: circleAddress,
        name,
        title,
        description,
        category: template.category,
        tags: template.tags,
        contribution: `${contributionStr} MNEE`,
        members: maxMembers,
        roundDays,
        creator: creatorName,
        createdAt: new Date().toISOString(),
        stage: "created",
      });

      console.log(`  [${i + 1}/${CONFIG.NUM_CIRCLES}] "${name}" - ${contributionStr} MNEE x ${maxMembers} members`);

      if (CONFIG.TX_DELAY > 0) {
        await new Promise(r => setTimeout(r, CONFIG.TX_DELAY));
      }
    } catch (e) {
      console.log(`  [${i + 1}] Failed: ${(e as Error).message?.slice(0, 60)}`);
      stats.failed++;
    }
  }
  console.log();

  // ============ STEP 3: Have bots join circles ============
  if (CONFIG.SIMULATE_JOINS && createdCircles.length > 0) {
    console.log("▶ Step 3: Bots joining circles...\n");
    
    for (const circle of createdCircles) {
      const numJoiners = Math.min(circle.maxMembers - 1, wallets.length - 1);
      
      for (let j = 0; j < numJoiners; j++) {
        const joinerIdx = (circle.creatorIdx + j + 1) % wallets.length;
        const joiner = wallets[joinerIdx];
        
        try {
          // Check if already member
          const isMember = await publicClient.readContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "isMember",
            args: [joiner.account.address],
          });
          if (isMember) continue;

          // Approve circle for collateral + contributions
          const approveHash = await joiner.writeContract({
            address: CONFIG.MNEE_ADDRESS,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [circle.address, parseUnits("100000000", decimals)],
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });

          // Join
          const joinHash = await joiner.writeContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "join",
          });
          await publicClient.waitForTransactionReceipt({ hash: joinHash });
          
          stats.joined++;
          console.log(`  ${USER_NAMES[joinerIdx] || `User${joinerIdx}`} joined "${circle.name}"`);
        } catch (error: any) {
          console.error(`  ✗ Failed to join: ${error.shortMessage || error.message}`);
        }
      }
    }
    console.log();
  }

  // ============ STEP 4: Start circles and make contributions ============
  if (CONFIG.SIMULATE_START && createdCircles.length > 0) {
    console.log("▶ Step 4: Starting circles & making contributions...\n");
    
    for (const circle of createdCircles) {
      try {
        // Check state and member count
        const info = await publicClient.readContract({
          address: circle.address,
          abi: ROSCA_ABI,
          functionName: "getROSCAInfo",
        }) as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
        
        const roscaState = info[0];
        const memberCount = Number(info[3]);
        
        // Start if PENDING (state 0) and has enough members
        if (roscaState === 0 && memberCount >= 3) {
          const creator = wallets[circle.creatorIdx];
          const startHash = await creator.writeContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "startROSCA",
          });
          await publicClient.waitForTransactionReceipt({ hash: startHash });
          console.log(`  ▶ Started "${circle.name}" with ${memberCount} members`);
          
          // Update metadata
          const meta = circleMetadata.find(m => m.address === circle.address);
          if (meta) meta.stage = "active";
        }

        // Get members and contribute
        if (CONFIG.SIMULATE_CONTRIBUTIONS) {
          const members = await publicClient.readContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "getAllMembers",
          }) as readonly { addr: Address; isActive: boolean }[];
          
          for (const member of members) {
            if (!member.isActive) continue;
            
            const botIdx = accounts.findIndex(a => a.address.toLowerCase() === member.addr.toLowerCase());
            if (botIdx < 0) continue;
            
            try {
              const contributeHash = await wallets[botIdx].writeContract({
                address: circle.address,
                abi: ROSCA_ABI,
                functionName: "contribute",
              });
              await publicClient.waitForTransactionReceipt({ hash: contributeHash });
              stats.contributions++;
            } catch {}
          }
          
          console.log(`  ✓ Contributions made for "${circle.name}"`);
        }
      } catch {}
    }
    console.log();
  }

  // ============ STEP 5: Advance time and run bidding ============
  if (CONFIG.SIMULATE_BIDS && createdCircles.length > 0) {
    console.log("▶ Step 5: Advancing time & placing bids...\n");
    
    // Advance time by 2 hours to pass contribution deadline
    await advanceTime(CONFIG.RPC_URL, 2 * 60 * 60);
    console.log("  ⏩ Time advanced 2 hours");
    
    for (const circle of createdCircles) {
      try {
        const anyWallet = wallets[0];
        
        // Try to advance to bidding
        try {
          const advanceHash = await anyWallet.writeContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "advanceToBidding",
          });
          await publicClient.waitForTransactionReceipt({ hash: advanceHash });
        } catch {}

        // End grace period if needed
        try {
          const graceHash = await anyWallet.writeContract({
            address: circle.address,
            abi: ROSCA_ABI,
            functionName: "endGracePeriod",
          });
          await publicClient.waitForTransactionReceipt({ hash: graceHash });
        } catch {}

        // Get members and place bids
        const members = await publicClient.readContract({
          address: circle.address,
          abi: ROSCA_ABI,
          functionName: "getAllMembers",
        }) as readonly { addr: Address; hasReceivedPayout: boolean; isActive: boolean }[];
        
        const eligibleMembers = members.filter(m => m.isActive && !m.hasReceivedPayout);
        const memberCount = members.filter(m => m.isActive).length;
        const potAmount = circle.contribution * BigInt(memberCount);
        
        for (let i = 0; i < eligibleMembers.length && i < 3; i++) {
          const member = eligibleMembers[i];
          const botIdx = accounts.findIndex(a => a.address.toLowerCase() === member.addr.toLowerCase());
          if (botIdx < 0) continue;
          
          // Bid: full pot minus some discount (competitive bidding)
          const discount = BigInt(i * 5) * parseUnits("1", decimals);
          const bidAmount = potAmount > discount ? potAmount - discount : potAmount;
          
          try {
            const bidHash = await wallets[botIdx].writeContract({
              address: circle.address,
              abi: ROSCA_ABI,
              functionName: "placeBid",
              args: [bidAmount],
            });
            await publicClient.waitForTransactionReceipt({ hash: bidHash });
            stats.bids++;
            console.log(`  ${USER_NAMES[botIdx] || `User${botIdx}`} bid ${formatUnits(bidAmount, decimals)} MNEE on "${circle.name}"`);
          } catch {}
        }
        
        // Update metadata
        const meta = circleMetadata.find(m => m.address === circle.address);
        if (meta) meta.stage = "bidding";
      } catch {}
    }
    console.log();
  }

  // ============ STEP 6: Settle rounds (payouts) ============
  if (CONFIG.SIMULATE_PAYOUTS && createdCircles.length > 0) {
    console.log("▶ Step 6: Settling rounds & paying winners...\n");
    
    // Advance time to pass bidding deadline
    await advanceTime(CONFIG.RPC_URL, 1 * 60 * 60);
    console.log("  ⏩ Time advanced 1 hour");
    
    for (const circle of createdCircles) {
      try {
        const anyWallet = wallets[0];
        const settleHash = await anyWallet.writeContract({
          address: circle.address,
          abi: ROSCA_ABI,
          functionName: "settleRound",
        });
        await publicClient.waitForTransactionReceipt({ hash: settleHash });
        stats.payouts++;
        console.log(`  ✓ Round settled for "${circle.name}"`);
        
        // Update metadata
        const meta = circleMetadata.find(m => m.address === circle.address);
        if (meta) meta.stage = "payout";
      } catch {}
    }
    console.log();
  }

  // ============ Write metadata ============
  const outDir = path.join(__dirname, "..", "public", "seed");
  fs.mkdirSync(outDir, { recursive: true });
  
  const metadataPath = path.join(outDir, "circles.json");
  const metadataMap = Object.fromEntries(
    circleMetadata.map(c => [c.address.toLowerCase(), c])
  );
  fs.writeFileSync(metadataPath, JSON.stringify(metadataMap, null, 2));

  // ============ Summary ============
  console.log("╔════════════════════════════════════════════╗");
  console.log("║   Seeding Complete!                        ║");
  console.log("╚════════════════════════════════════════════╝");
  console.log(`\nStats:`);
  console.log(`  Circles created: ${stats.created}`);
  console.log(`  Total joins: ${stats.joined}`);
  console.log(`  Contributions: ${stats.contributions}`);
  console.log(`  Bids placed: ${stats.bids}`);
  console.log(`  Rounds settled: ${stats.payouts}`);
  console.log(`  Failed: ${stats.failed}`);
  console.log(`\nMetadata: frontend/public/seed/circles.json`);
  console.log(`\nOpen http://localhost:3000 to view the demo`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
