#!/usr/bin/env npx ts-node
// @ts-nocheck
/**
 * ROSCA Demo Stage Runner
 *
 * Runs a simulation to bring the demo to a specific stage for video recording.
 * Uses deterministic bot wallets and realistic circle data.
 *
 * Usage:
 *   npx ts-node scripts/demo-stage.ts empty       # Fresh state, no circles
 *   npx ts-node scripts/demo-stage.ts created     # Circles created, members joined
 *   npx ts-node scripts/demo-stage.ts funded      # Everyone has MNEE + approvals
 *   npx ts-node scripts/demo-stage.ts mid-round   # Some contributed, some not
 *   npx ts-node scripts/demo-stage.ts bidding     # Bids placed
 *   npx ts-node scripts/demo-stage.ts payout      # Round settled, winner paid
 *   npx ts-node scripts/demo-stage.ts completed   # 1-2 full rounds done
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  formatUnits,
  type Address,
  type Hex,
  decodeEventLog,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount, english, generateMnemonic, mnemonicToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import * as fs from "fs";
import * as path from "path";

// ============ Configuration ============

const CONFIG = {
  RPC_URL: process.env.FORK_RPC_URL || "http://127.0.0.1:8545",
  FACTORY_ADDRESS: "" as Address,
  MNEE_ADDRESS: "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF" as Address,
  REPUTATION_ADDRESS: "" as Address,
  
  // Deterministic seed for reproducible bot wallets
  SEED_MNEMONIC: process.env.DEMO_MNEMONIC || "test test test test test test test test test test test junk",
  NUM_BOTS: 12,
  
  // MNEE has 2 decimals
  DECIMALS: 2,
};

// ============ Realistic Data ============

const CIRCLE_CONFIGS = [
  {
    name: "School Fees Savers",
    category: "education",
    contribution: "100",
    maxMembers: 5,
    roundDays: 7,
  },
  {
    name: "Rent Relief Circle",
    category: "housing",
    contribution: "200",
    maxMembers: 4,
    roundDays: 14,
  },
  {
    name: "Small Biz Boost",
    category: "business",
    contribution: "500",
    maxMembers: 6,
    roundDays: 30,
  },
  {
    name: "Emergency Fund",
    category: "emergency",
    contribution: "50",
    maxMembers: 8,
    roundDays: 7,
  },
  {
    name: "Wedding Savings",
    category: "events",
    contribution: "150",
    maxMembers: 5,
    roundDays: 14,
  },
];

const BOT_NAMES = [
  "Alice", "Bob", "Charlie", "Diana", "Eve", "Frank",
  "Grace", "Henry", "Ivy", "Jack", "Kate", "Leo",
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
  { inputs: [], name: "creator", outputs: [{ name: "", type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "isMember", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "hasReceivedPayout", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], name: "hasContributed", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getAllMembers", outputs: [{ components: [{ name: "addr", type: "address" }, { name: "collateralDeposited", type: "uint256" }, { name: "hasReceivedPayout", type: "bool" }, { name: "isActive", type: "bool" }], name: "", type: "tuple[]" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "contributionAmount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "currentRound", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "state", outputs: [{ name: "", type: "uint8" }], stateMutability: "view", type: "function" },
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
] as const;

const ERC20_ABI = [
  { inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], name: "transfer", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], name: "approve", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "account", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

// ============ Logging ============

const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  red: "\x1b[31m",
};

const log = {
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  success: (msg: string) => console.log(`${colors.green}[OK]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  error: (msg: string) => console.log(`${colors.red}[ERR]${colors.reset} ${msg}`),
  stage: (msg: string) => console.log(`\n${colors.bright}${colors.cyan}▶ ${msg}${colors.reset}\n`),
  bot: (name: string, msg: string) => console.log(`  ${colors.magenta}[${name}]${colors.reset} ${msg}`),
  tx: (hash: string) => console.log(`    ${colors.yellow}tx:${colors.reset} ${hash.slice(0, 18)}...`),
};

// ============ Bot Wallet Management ============

interface BotWallet {
  name: string;
  address: Address;
  privateKey: Hex;
  index: number;
}

function generateDeterministicBots(mnemonic: string, count: number): BotWallet[] {
  const bots: BotWallet[] = [];
  
  for (let i = 0; i < count; i++) {
    const account = mnemonicToAccount(mnemonic, { addressIndex: i });
    bots.push({
      name: BOT_NAMES[i] || `Bot${i + 1}`,
      address: account.address,
      privateKey: account.getHdKey().privateKey
        ? `0x${Buffer.from(account.getHdKey().privateKey!).toString("hex")}` as Hex
        : "0x" as Hex,
      index: i,
    });
  }
  
  return bots;
}

function saveBotWallets(bots: BotWallet[]): void {
  const walletsPath = path.join(__dirname, ".bot-wallets.json");
  const data = bots.map(b => ({
    name: b.name,
    address: b.address,
    privateKey: b.privateKey,
  }));
  fs.writeFileSync(walletsPath, JSON.stringify(data, null, 2));
  log.info(`Saved ${bots.length} bot wallets to .bot-wallets.json`);
}

// ============ Chain Helpers ============

function getForkChain() {
  return {
    ...mainnet,
    id: 1,
    rpcUrls: {
      default: { http: [CONFIG.RPC_URL] },
    },
  };
}

function getPublicClient(): PublicClient {
  return createPublicClient({
    chain: getForkChain(),
    transport: http(CONFIG.RPC_URL),
  }) as PublicClient;
}

function getWalletClient(privateKey: Hex): WalletClient {
  const account = privateKeyToAccount(privateKey);
  return createWalletClient({
    account,
    chain: getForkChain(),
    transport: http(CONFIG.RPC_URL),
  });
}

// Anvil's first pre-funded account (deployer/whale)
const ANVIL_DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as Hex;

async function impersonateAndFund(
  publicClient: PublicClient,
  target: Address,
  amount: bigint
): Promise<void> {
  // Use Anvil's setBalance to fund with ETH
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "anvil_setBalance",
      params: [target, `0x${(amount * 10n ** 18n).toString(16)}`],
    }),
  });
}

async function transferMNEE(
  publicClient: PublicClient,
  from: Hex,
  to: Address,
  amount: bigint
): Promise<void> {
  // Impersonate a whale - use the mainnet MNEE treasury/deployer if needed
  // For a fork, we impersonate and steal from an existing holder
  const walletClient = getWalletClient(from);
  
  const hash = await walletClient.writeContract({
    address: CONFIG.MNEE_ADDRESS,
    abi: ERC20_ABI,
    functionName: "transfer",
    args: [to, amount],
  });
  
  await publicClient.waitForTransactionReceipt({ hash });
}

async function advanceTime(seconds: number): Promise<void> {
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "evm_increaseTime",
      params: [seconds],
    }),
  });
  
  await fetch(CONFIG.RPC_URL, {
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

// ============ Load Deployment ============

function loadDeployment(): boolean {
  const deploymentPath = path.join(__dirname, "..", "..", "deployment-fork.json");
  if (fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
    CONFIG.FACTORY_ADDRESS = deployment.contracts.ROSCAFactory as Address;
    CONFIG.REPUTATION_ADDRESS = deployment.contracts.ReputationRegistry as Address;
    if (deployment.contracts.MNEE) {
      CONFIG.MNEE_ADDRESS = deployment.contracts.MNEE as Address;
    }
    return true;
  }
  return false;
}

// ============ Circle Metadata ============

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

function saveCircleMetadata(circles: CircleMetadata[]): void {
  const outDir = path.join(__dirname, "..", "public", "seed");
  fs.mkdirSync(outDir, { recursive: true });
  
  const metadataPath = path.join(outDir, "circles.json");
  const metadataMap = Object.fromEntries(
    circles.map(c => [c.address.toLowerCase(), c])
  );
  fs.writeFileSync(metadataPath, JSON.stringify(metadataMap, null, 2));
  log.info(`Saved circle metadata to public/seed/circles.json`);
}

// ============ Stage Implementations ============

type Stage = "empty" | "created" | "funded" | "mid-round" | "bidding" | "payout" | "completed";

interface DemoState {
  bots: BotWallet[];
  circles: { address: Address; config: typeof CIRCLE_CONFIGS[0]; creator: BotWallet }[];
  metadata: CircleMetadata[];
}

async function stageEmpty(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: EMPTY - Fresh deployment, no circles");
  
  // Generate deterministic bots
  const bots = generateDeterministicBots(CONFIG.SEED_MNEMONIC, CONFIG.NUM_BOTS);
  saveBotWallets(bots);
  
  log.info(`Generated ${bots.length} deterministic bot wallets`);
  bots.slice(0, 5).forEach(b => log.bot(b.name, b.address));
  if (bots.length > 5) log.info(`  ... and ${bots.length - 5} more`);
  
  return { bots, circles: [], metadata: [] };
}

async function stageCreated(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: CREATED - Circles created, members joined");
  
  const state = await stageEmpty(publicClient);
  const { bots } = state;
  
  // Fund bots with ETH
  log.info("Funding bots with ETH...");
  for (const bot of bots) {
    await impersonateAndFund(publicClient, bot.address, 10n); // 10 ETH each
  }
  log.success("All bots funded with ETH");
  
  // Fund bots with MNEE by impersonating a whale
  log.info("Funding bots with MNEE...");
  
  // First, find a MNEE whale by checking known addresses or using Anvil impersonation
  // On mainnet fork, we can impersonate any address
  const mneeAmount = parseUnits("10000", CONFIG.DECIMALS); // 10,000 MNEE each
  
  for (const bot of bots) {
    // Use anvil_setStorageAt or impersonate to give MNEE
    // For simplicity, we'll impersonate a known holder and transfer
    // Or use the deployer account which should have access
    
    await fetch(CONFIG.RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "anvil_impersonateAccount",
        params: [CONFIG.MNEE_ADDRESS], // Impersonate the token contract itself
      }),
    });
  }
  
  // Actually, let's use the Anvil deployer which is pre-funded and impersonate a whale
  const deployerWallet = getWalletClient(ANVIL_DEPLOYER_KEY);
  
  // Get a known MNEE holder (we'll use the token contract owner or a large holder)
  // For demo, we mint to bots by manipulating storage or use a mock approach
  
  // Simpler: The Anvil deployer can receive MNEE from impersonated accounts
  // Let's impersonate the MNEE contract deployer/owner
  const MNEE_DEPLOYER = "0x7812BCbAb36F24F8e8c64b3fE8E8b83dC1A11e45"; // Example whale
  
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "anvil_impersonateAccount",
      params: [MNEE_DEPLOYER],
    }),
  });
  
  // Check balance of whale
  const whaleBalance = await publicClient.readContract({
    address: CONFIG.MNEE_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: [MNEE_DEPLOYER as Address],
  });
  
  log.info(`MNEE whale balance: ${formatUnits(whaleBalance, CONFIG.DECIMALS)} MNEE`);
  
  if (whaleBalance > 0n) {
    // Transfer from whale to bots
    const whaleWallet = createWalletClient({
      account: MNEE_DEPLOYER as Address,
      chain: getForkChain(),
      transport: http(CONFIG.RPC_URL),
    });
    
    for (const bot of bots) {
      try {
        const hash = await whaleWallet.writeContract({
          address: CONFIG.MNEE_ADDRESS,
          abi: ERC20_ABI,
          functionName: "transfer",
          args: [bot.address, mneeAmount],
        });
        await publicClient.waitForTransactionReceipt({ hash });
        log.bot(bot.name, `Received ${formatUnits(mneeAmount, CONFIG.DECIMALS)} MNEE`);
      } catch (e) {
        log.warn(`Failed to fund ${bot.name}: ${(e as Error).message?.slice(0, 50)}`);
      }
    }
  } else {
    log.warn("Whale has no MNEE - trying alternative approach");
    // Alternative: use setStorageAt to directly set balances (more reliable for demo)
  }
  
  // Stop impersonation
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "anvil_stopImpersonatingAccount",
      params: [MNEE_DEPLOYER],
    }),
  });
  
  // Create circles
  log.info("Creating circles...");
  const circles: DemoState["circles"] = [];
  const metadata: CircleMetadata[] = [];
  
  for (let i = 0; i < CIRCLE_CONFIGS.length; i++) {
    const config = CIRCLE_CONFIGS[i];
    const creator = bots[i % bots.length];
    const walletClient = getWalletClient(creator.privateKey);
    
    const contribution = parseUnits(config.contribution, CONFIG.DECIMALS);
    const roundDuration = BigInt(config.roundDays * 24 * 60 * 60);
    const gracePeriod = BigInt(2 * 24 * 60 * 60); // 2 days
    
    try {
      // Approve factory
      const approveAmount = parseUnits("100000", CONFIG.DECIMALS);
      const approveHash = await walletClient.writeContract({
        address: CONFIG.MNEE_ADDRESS,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [CONFIG.FACTORY_ADDRESS, approveAmount],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveHash });
      
      // Create circle
      const createHash = await walletClient.writeContract({
        address: CONFIG.FACTORY_ADDRESS,
        abi: FACTORY_ABI,
        functionName: "createROSCA",
        args: [contribution, BigInt(config.maxMembers), roundDuration, gracePeriod],
      });
      
      const receipt = await publicClient.waitForTransactionReceipt({ hash: createHash });
      
      // Extract circle address from event
      let circleAddress: Address | null = null;
      for (const eventLog of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: FACTORY_ABI,
            data: eventLog.data,
            topics: eventLog.topics,
          });
          if (decoded.eventName === "ROSCACreated") {
            circleAddress = (decoded.args as any).roscaAddress;
            break;
          }
        } catch {}
      }
      
      if (circleAddress) {
        circles.push({ address: circleAddress, config, creator });
        metadata.push({
          address: circleAddress,
          name: config.name,
          category: config.category,
          contribution: `${config.contribution} MNEE`,
          members: config.maxMembers,
          roundDays: config.roundDays,
          creator: creator.name,
          createdAt: new Date().toISOString(),
        });
        log.success(`Created "${config.name}" at ${circleAddress.slice(0, 12)}...`);
        log.tx(createHash);
      }
    } catch (e) {
      log.error(`Failed to create "${config.name}": ${(e as Error).message?.slice(0, 50)}`);
    }
  }
  
  // Have bots join circles
  log.info("Bots joining circles...");
  for (const circle of circles) {
    const { address: circleAddress, config, creator } = circle;
    const maxJoiners = Math.min(config.maxMembers - 1, 4); // Leave room, max 4 joiners
    
    // Pick joiners (not the creator)
    const joiners = bots.filter(b => b.address !== creator.address).slice(0, maxJoiners);
    
    for (const joiner of joiners) {
      try {
        const walletClient = getWalletClient(joiner.privateKey);
        
        // Approve circle for collateral
        const approveHash = await walletClient.writeContract({
          address: CONFIG.MNEE_ADDRESS,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [circleAddress, parseUnits("50000", CONFIG.DECIMALS)],
        });
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
        
        // Join
        const joinHash = await walletClient.writeContract({
          address: circleAddress,
          abi: ROSCA_ABI,
          functionName: "join",
        });
        await publicClient.waitForTransactionReceipt({ hash: joinHash });
        log.bot(joiner.name, `Joined "${config.name}"`);
      } catch (e) {
        // May fail if circle is full or already joined
      }
    }
  }
  
  saveCircleMetadata(metadata);
  state.circles = circles;
  state.metadata = metadata;
  
  return state;
}

async function stageFunded(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: FUNDED - All approvals done, ready to contribute");
  
  // Created includes funding, so just return that
  return await stageCreated(publicClient);
}

async function stageMidRound(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: MID-ROUND - Some contributions made, some pending");
  
  const state = await stageCreated(publicClient);
  const { bots, circles } = state;
  
  // Start circles that have enough members
  log.info("Starting circles...");
  for (const circle of circles) {
    const { address: circleAddress, creator } = circle;
    
    try {
      const info = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getROSCAInfo",
      }) as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
      
      const roscaState = info[0];
      const memberCount = Number(info[3]);
      
      // State 0 = PENDING, need at least 3 members to start
      if (roscaState === 0 && memberCount >= 3) {
        const walletClient = getWalletClient(creator.privateKey);
        const startHash = await walletClient.writeContract({
          address: circleAddress,
          abi: ROSCA_ABI,
          functionName: "startROSCA",
        });
        await publicClient.waitForTransactionReceipt({ hash: startHash });
        log.success(`Started circle ${circleAddress.slice(0, 12)}...`);
      }
    } catch (e) {
      log.warn(`Could not start circle: ${(e as Error).message?.slice(0, 40)}`);
    }
  }
  
  // Have some members contribute
  log.info("Making partial contributions...");
  for (const circle of circles) {
    const { address: circleAddress, config } = circle;
    
    try {
      const info = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getROSCAInfo",
      }) as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
      
      const roscaState = info[0];
      if (roscaState !== 1) continue; // Only ACTIVE circles
      
      const members = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getAllMembers",
      }) as readonly { addr: Address; collateralDeposited: bigint; hasReceivedPayout: boolean; isActive: boolean }[];
      
      // Have ~60% of members contribute
      const contributingCount = Math.ceil(members.length * 0.6);
      
      for (let i = 0; i < contributingCount; i++) {
        const member = members[i];
        if (!member.isActive) continue;
        
        const bot = bots.find(b => b.address.toLowerCase() === member.addr.toLowerCase());
        if (!bot) continue;
        
        try {
          const walletClient = getWalletClient(bot.privateKey);
          const contributeHash = await walletClient.writeContract({
            address: circleAddress,
            abi: ROSCA_ABI,
            functionName: "contribute",
          });
          await publicClient.waitForTransactionReceipt({ hash: contributeHash });
          log.bot(bot.name, `Contributed to "${config.name}"`);
        } catch {}
      }
    } catch {}
  }
  
  return state;
}

async function stageBidding(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: BIDDING - Contributions done, bids placed");
  
  const state = await stageMidRound(publicClient);
  const { bots, circles } = state;
  
  // Advance time past contribution deadline
  log.info("Advancing time to bidding phase...");
  await advanceTime(8 * 24 * 60 * 60); // +8 days
  
  // Advance circles to bidding phase
  for (const circle of circles) {
    const { address: circleAddress } = circle;
    
    try {
      // Try to advance to bidding
      const deployerWallet = getWalletClient(ANVIL_DEPLOYER_KEY);
      
      try {
        const advanceHash = await deployerWallet.writeContract({
          address: circleAddress,
          abi: ROSCA_ABI,
          functionName: "advanceToBidding",
        });
        await publicClient.waitForTransactionReceipt({ hash: advanceHash });
        log.success(`Advanced ${circleAddress.slice(0, 12)}... to bidding`);
      } catch {}
      
      // Try ending grace period if needed
      try {
        const graceHash = await deployerWallet.writeContract({
          address: circleAddress,
          abi: ROSCA_ABI,
          functionName: "endGracePeriod",
        });
        await publicClient.waitForTransactionReceipt({ hash: graceHash });
      } catch {}
    } catch {}
  }
  
  // Place bids
  log.info("Placing bids...");
  for (const circle of circles) {
    const { address: circleAddress, config } = circle;
    
    try {
      const roundInfo = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getCurrentRound",
      }) as { state: number; potAmount: bigint };
      
      if (roundInfo.state !== 1) continue; // Not in bidding
      
      const members = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getAllMembers",
      }) as readonly { addr: Address; hasReceivedPayout: boolean; isActive: boolean }[];
      
      const eligibleMembers = members.filter(m => m.isActive && !m.hasReceivedPayout);
      const contributionAmount = parseUnits(config.contribution, CONFIG.DECIMALS);
      const potAmount = contributionAmount * BigInt(members.length);
      
      for (let i = 0; i < eligibleMembers.length && i < 3; i++) {
        const member = eligibleMembers[i];
        const bot = bots.find(b => b.address.toLowerCase() === member.addr.toLowerCase());
        if (!bot) continue;
        
        // Bid slightly less than pot (competitive)
        const bidAmount = potAmount - BigInt(i * 5) * parseUnits("1", CONFIG.DECIMALS);
        
        try {
          const walletClient = getWalletClient(bot.privateKey);
          const bidHash = await walletClient.writeContract({
            address: circleAddress,
            abi: ROSCA_ABI,
            functionName: "placeBid",
            args: [bidAmount],
          });
          await publicClient.waitForTransactionReceipt({ hash: bidHash });
          log.bot(bot.name, `Bid ${formatUnits(bidAmount, CONFIG.DECIMALS)} MNEE on "${config.name}"`);
        } catch {}
      }
    } catch {}
  }
  
  return state;
}

async function stagePayout(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: PAYOUT - Round settled, winner paid");
  
  const state = await stageBidding(publicClient);
  const { circles } = state;
  
  // Advance time past bidding deadline
  log.info("Advancing time to settlement...");
  await advanceTime(4 * 24 * 60 * 60); // +4 days
  
  // Settle rounds
  log.info("Settling rounds...");
  for (const circle of circles) {
    const { address: circleAddress, config } = circle;
    
    try {
      const deployerWallet = getWalletClient(ANVIL_DEPLOYER_KEY);
      const settleHash = await deployerWallet.writeContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "settleRound",
      });
      await publicClient.waitForTransactionReceipt({ hash: settleHash });
      log.success(`Settled round for "${config.name}"`);
    } catch (e) {
      log.warn(`Could not settle: ${(e as Error).message?.slice(0, 40)}`);
    }
  }
  
  return state;
}

async function stageCompleted(publicClient: PublicClient): Promise<DemoState> {
  log.stage("Stage: COMPLETED - Multiple rounds done with history");
  
  const state = await stagePayout(publicClient);
  const { bots, circles } = state;
  
  // Run 1-2 more rounds
  log.info("Running additional rounds...");
  
  for (let round = 0; round < 2; round++) {
    log.info(`\n--- Round ${round + 2} ---`);
    
    // Contributions
    for (const circle of circles) {
      const { address: circleAddress, config } = circle;
      
      try {
        const members = await publicClient.readContract({
          address: circleAddress,
          abi: ROSCA_ABI,
          functionName: "getAllMembers",
        }) as readonly { addr: Address; isActive: boolean }[];
        
        for (const member of members) {
          if (!member.isActive) continue;
          
          const bot = bots.find(b => b.address.toLowerCase() === member.addr.toLowerCase());
          if (!bot) continue;
          
          try {
            const walletClient = getWalletClient(bot.privateKey);
            const contributeHash = await walletClient.writeContract({
              address: circleAddress,
              abi: ROSCA_ABI,
              functionName: "contribute",
            });
            await publicClient.waitForTransactionReceipt({ hash: contributeHash });
          } catch {}
        }
      } catch {}
    }
    
    // Advance time
    await advanceTime(8 * 24 * 60 * 60);
    
    // Advance to bidding, place bids, settle
    for (const circle of circles) {
      const { address: circleAddress } = circle;
      const deployerWallet = getWalletClient(ANVIL_DEPLOYER_KEY);
      
      try { 
        await deployerWallet.writeContract({ address: circleAddress, abi: ROSCA_ABI, functionName: "advanceToBidding" });
      } catch {}
      try {
        await deployerWallet.writeContract({ address: circleAddress, abi: ROSCA_ABI, functionName: "endGracePeriod" });
      } catch {}
      
      // Quick bid
      const members = await publicClient.readContract({
        address: circleAddress,
        abi: ROSCA_ABI,
        functionName: "getAllMembers",
      }) as readonly { addr: Address; hasReceivedPayout: boolean; isActive: boolean }[];
      
      const eligible = members.find(m => m.isActive && !m.hasReceivedPayout);
      if (eligible) {
        const bot = bots.find(b => b.address.toLowerCase() === eligible.addr.toLowerCase());
        if (bot) {
          try {
            const walletClient = getWalletClient(bot.privateKey);
            await walletClient.writeContract({
              address: circleAddress,
              abi: ROSCA_ABI,
              functionName: "placeBid",
              args: [parseUnits("100", CONFIG.DECIMALS)],
            });
          } catch {}
        }
      }
    }
    
    // Advance and settle
    await advanceTime(4 * 24 * 60 * 60);
    
    for (const circle of circles) {
      try {
        const deployerWallet = getWalletClient(ANVIL_DEPLOYER_KEY);
        await deployerWallet.writeContract({
          address: circle.address,
          abi: ROSCA_ABI,
          functionName: "settleRound",
        });
        log.success(`Round ${round + 2} settled for "${circle.config.name}"`);
      } catch {}
    }
  }
  
  return state;
}

// ============ Main ============

async function main() {
  const stage = (process.argv[2] || "created") as Stage;
  
  const validStages: Stage[] = ["empty", "created", "funded", "mid-round", "bidding", "payout", "completed"];
  if (!validStages.includes(stage)) {
    console.error(`Invalid stage: ${stage}`);
    console.error(`Valid stages: ${validStages.join(", ")}`);
    process.exit(1);
  }
  
  console.log("╔════════════════════════════════════════╗");
  console.log("║   ROSCA Demo Stage Runner              ║");
  console.log("╚════════════════════════════════════════╝\n");
  
  if (!loadDeployment()) {
    log.error("No deployment-fork.json found. Run `bash demo.sh` first.");
    process.exit(1);
  }
  
  log.info(`RPC: ${CONFIG.RPC_URL}`);
  log.info(`Factory: ${CONFIG.FACTORY_ADDRESS}`);
  log.info(`MNEE: ${CONFIG.MNEE_ADDRESS}`);
  log.info(`Target stage: ${stage}`);
  
  const publicClient = getPublicClient();
  
  const stageHandlers: Record<Stage, (pc: PublicClient) => Promise<DemoState>> = {
    "empty": stageEmpty,
    "created": stageCreated,
    "funded": stageFunded,
    "mid-round": stageMidRound,
    "bidding": stageBidding,
    "payout": stagePayout,
    "completed": stageCompleted,
  };
  
  try {
    const state = await stageHandlers[stage](publicClient);
    
    console.log("\n╔════════════════════════════════════════╗");
    console.log("║   ✓ Stage Complete!                    ║");
    console.log("╚════════════════════════════════════════╝\n");
    
    log.info(`Bots: ${state.bots.length}`);
    log.info(`Circles: ${state.circles.length}`);
    log.info(`\nOpen http://localhost:3000 to view the demo`);
    
  } catch (e) {
    log.error(`Stage failed: ${(e as Error).message}`);
    console.error(e);
    process.exit(1);
  }
}

main();
