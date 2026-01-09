#!/usr/bin/env npx ts-node
/**
 * ROSCA Demo Seeder - Generates realistic circle activity for hackathon demo
 * 
 * Creates circles with human-like names, realistic amounts, and proper lifecycle events.
 * Designed for Anvil fork of Ethereum mainnet.
 * 
 * Usage:
 *   npm run seed:demo
 */

import "dotenv/config";
import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  formatUnits,
  type Address,
  type Hex,
  decodeEventLog,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import * as fs from "fs";
import * as path from "path";

// ============ Configuration ============

const CONFIG = {
  RPC_URL: process.env.FORK_RPC_URL || "http://127.0.0.1:8545",
  
  // Contract addresses (loaded from deployment-fork.json or env)
  FACTORY_ADDRESS: process.env.NEXT_PUBLIC_FACTORY_ADDRESS as Address,
  MNEE_ADDRESS: (process.env.NEXT_PUBLIC_MNEE_ADDRESS || "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF") as Address,
  
  // Seeding parameters
  NUM_CIRCLES: Number(process.env.SEED_CIRCLES || 50),
  NUM_USERS: Number(process.env.SEED_USERS || 20),
  SEED: Number(process.env.SEED || 2026),
  
  // Delays between operations (ms) - set to 0 for max speed
  TX_DELAY: Number(process.env.TX_DELAY || 100),
};

// ============ Realistic Data ============

const CIRCLE_TEMPLATES = [
  {
    category: "education",
    names: [
      "School Fees Circle", "Tuition Boost", "Semester Saver", "Education Fund",
      "College Prep Group", "Study Abroad Savings", "Book & Supplies Circle",
    ],
    contributions: ["50", "75", "100", "150", "200"],
    memberRange: [4, 6],
    roundDays: [7, 14],
  },
  {
    category: "housing",
    names: [
      "Rent Relief Circle", "Housing Helper", "Monthly Rent Saver", "Apartment Fund",
      "Home Down Payment", "Landlord's Friend", "Roommate Savings",
    ],
    contributions: ["100", "150", "200", "250", "300"],
    memberRange: [3, 5],
    roundDays: [7, 14, 30],
  },
  {
    category: "business",
    names: [
      "Small Biz Boost", "Startup Saver", "Inventory Circle", "Business Capital",
      "Entrepreneur Fund", "Side Hustle Savings", "Vendor Collective",
    ],
    contributions: ["200", "300", "500", "750", "1000"],
    memberRange: [4, 8],
    roundDays: [14, 30],
  },
  {
    category: "emergency",
    names: [
      "Emergency Fund", "Rainy Day Circle", "Safety Net Group", "Crisis Savings",
      "Family Security", "Health Emergency Fund", "Unexpected Expenses",
    ],
    contributions: ["25", "50", "75", "100"],
    memberRange: [5, 10],
    roundDays: [7],
  },
  {
    category: "events",
    names: [
      "Wedding Savings", "Birthday Fund", "Holiday Gift Circle", "Vacation Saver",
      "Anniversary Celebration", "Party Planning", "Travel Together",
    ],
    contributions: ["50", "100", "150", "200"],
    memberRange: [4, 8],
    roundDays: [7, 14],
  },
  {
    category: "community",
    names: [
      "Neighborhood Fund", "Church Savings", "Community Project", "Village Circle",
      "Youth Group Saver", "Women's Collective", "Men's Support Circle",
    ],
    contributions: ["20", "30", "50", "75"],
    memberRange: [6, 12],
    roundDays: [7, 14],
  },
];

const USER_NAMES = [
  "Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry",
  "Ivy", "Jack", "Kate", "Leo", "Mia", "Noah", "Olivia", "Paul",
  "Quinn", "Rose", "Sam", "Tina", "Uma", "Victor", "Wendy", "Xavier",
  "Yara", "Zack", "Amara", "Brian", "Chloe", "David", "Emma", "Felix",
];

// ============ ABIs (minimal for seeding) ============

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
  { inputs: [{ name: "user", type: "address" }], name: "isMember", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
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

// ============ Main Seeder ============

interface CircleMetadata {
  address: Address;
  name: string;
  category: string;
  contribution: string;
  members: number;
  roundDays: number;
  creator: string;
  createdAt: string;
}

async function main() {
  console.log("========================================");
  console.log("ROSCA Demo Seeder");
  console.log("========================================\n");

  // Load deployment addresses if not in env
  if (!CONFIG.FACTORY_ADDRESS) {
    const deploymentPath = path.join(__dirname, "..", "..", "deployment-fork.json");
    if (fs.existsSync(deploymentPath)) {
      const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
      CONFIG.FACTORY_ADDRESS = deployment.contracts.ROSCAFactory as Address;
      console.log("Loaded factory address from deployment-fork.json");
    } else {
      console.error("No factory address! Run deploy-fork.js first or set NEXT_PUBLIC_FACTORY_ADDRESS");
      process.exit(1);
    }
  }

  console.log("Config:");
  console.log("  RPC:", CONFIG.RPC_URL);
  console.log("  Factory:", CONFIG.FACTORY_ADDRESS);
  console.log("  MNEE:", CONFIG.MNEE_ADDRESS);
  console.log("  Circles to create:", CONFIG.NUM_CIRCLES);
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

  // Get Anvil's default accounts (pre-funded with 10000 ETH each)
  // These are deterministic from Anvil's default mnemonic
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

  // Use more accounts for variety
  const accounts = ANVIL_PRIVATE_KEYS.slice(0, Math.min(CONFIG.NUM_USERS, ANVIL_PRIVATE_KEYS.length))
    .map(pk => privateKeyToAccount(pk));

  const wallets = accounts.map(account =>
    createWalletClient({
      account,
      chain: forkChain,
      transport: http(CONFIG.RPC_URL),
    })
  );

  console.log(`Using ${wallets.length} accounts\n`);

  // Check MNEE decimals
  const decimals = await publicClient.readContract({
    address: CONFIG.MNEE_ADDRESS,
    abi: ERC20_ABI,
    functionName: "decimals",
  });
  console.log(`MNEE decimals: ${decimals}\n`);

  // Metadata for UI display
  const circleMetadata: CircleMetadata[] = [];
  const stats = { created: 0, joined: 0, failed: 0 };

  console.log("Creating circles...\n");

  for (let i = 0; i < CONFIG.NUM_CIRCLES; i++) {
    const template = pick(CIRCLE_TEMPLATES, rnd);
    const name = pick(template.names, rnd);
    const contributionStr = pick(template.contributions, rnd);
    const maxMembers = pickRange(template.memberRange[0], template.memberRange[1], rnd);
    const roundDays = pick(template.roundDays, rnd);
    const creatorIdx = Math.floor(rnd() * wallets.length);
    const creator = wallets[creatorIdx];
    const creatorName = USER_NAMES[creatorIdx % USER_NAMES.length];

    const contribution = parseUnits(contributionStr, decimals);
    const roundDuration = BigInt(roundDays * 24 * 60 * 60);
    const gracePeriod = BigInt(2 * 24 * 60 * 60); // 2 days

    try {
      // Approve MNEE spending (large amount for collateral + contributions)
      const approveAmount = parseUnits("100000", decimals);
      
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

      // Decode the ROSCACreated event to get the circle address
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
        } catch {
          // Not this event, continue
        }
      }

      if (!circleAddress) {
        console.log(`  [${i + 1}] Failed to extract circle address`);
        stats.failed++;
        continue;
      }

      stats.created++;

      const meta: CircleMetadata = {
        address: circleAddress,
        name,
        category: template.category,
        contribution: `${contributionStr} MNEE`,
        members: maxMembers,
        roundDays,
        creator: creatorName,
        createdAt: new Date().toISOString(),
      };
      circleMetadata.push(meta);

      console.log(`  [${i + 1}/${CONFIG.NUM_CIRCLES}] Created "${name}" - $${contributionStr}/round, ${maxMembers} members, ${roundDays}d rounds`);

      // Have some other users join (not all circles, not all slots)
      const joinerCount = Math.floor(rnd() * (maxMembers - 1)); // 0 to maxMembers-1 additional joiners
      
      for (let j = 0; j < joinerCount && j < wallets.length - 1; j++) {
        const joinerIdx = (creatorIdx + j + 1) % wallets.length;
        const joiner = wallets[joinerIdx];

        try {
          // Check if already a member
          const isMember = await publicClient.readContract({
            address: circleAddress,
            abi: ROSCA_ABI,
            functionName: "isMember",
            args: [joiner.account.address],
          });

          if (isMember) continue;

          // Approve spending
          const joinerApproveHash = await joiner.writeContract({
            address: CONFIG.MNEE_ADDRESS,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [circleAddress, approveAmount],
          });
          await publicClient.waitForTransactionReceipt({ hash: joinerApproveHash });

          // Join
          const joinHash = await joiner.writeContract({
            address: circleAddress,
            abi: ROSCA_ABI,
            functionName: "join",
          });
          await publicClient.waitForTransactionReceipt({ hash: joinHash });

          stats.joined++;
        } catch (e) {
          // Join failed (maybe full, or other constraint) - continue
        }
      }

      if (CONFIG.TX_DELAY > 0) {
        await new Promise(r => setTimeout(r, CONFIG.TX_DELAY));
      }

    } catch (e) {
      console.log(`  [${i + 1}] Failed: ${(e as Error).message?.slice(0, 60)}`);
      stats.failed++;
    }
  }

  // Write metadata file for frontend
  const outDir = path.join(__dirname, "..", "public", "seed");
  fs.mkdirSync(outDir, { recursive: true });
  
  const metadataPath = path.join(outDir, "circles.json");
  const metadataMap = Object.fromEntries(
    circleMetadata.map(c => [c.address.toLowerCase(), c])
  );
  fs.writeFileSync(metadataPath, JSON.stringify(metadataMap, null, 2));

  console.log("\n========================================");
  console.log("Seeding Complete!");
  console.log("========================================");
  console.log(`\nStats:`);
  console.log(`  Circles created: ${stats.created}`);
  console.log(`  Total joins: ${stats.joined}`);
  console.log(`  Failed: ${stats.failed}`);
  console.log(`\nMetadata written to: frontend/public/seed/circles.json`);
  console.log(`\nNext: cd frontend && npm run dev`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
