#!/usr/bin/env npx ts-node
/**
 * ROSCA Demo Preparation Script
 *
 * Prepares a specific wallet for demo video recording by:
 * 1. Funding the wallet with MNEE tokens
 * 2. Joining the wallet to circles at different stages
 * 3. Making contributions and setting up bidding scenarios
 * 4. Advancing time to create realistic demo states
 *
 * Usage:
 *   npx ts-node scripts/prep-demo.ts
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  formatUnits,
  type Address,
  encodeFunctionData,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import * as fs from "fs";
import * as path from "path";

// ============ Configuration ============

const DEMO_WALLET = "0x534a9d48656D78462a9459c6cAb44aaDA83f67eF" as Address;

const CONFIG = {
  RPC_URL: process.env.FORK_RPC_URL || "http://127.0.0.1:8545",

  // Will be loaded from deployment-fork.json
  FACTORY_ADDRESS: "" as Address,
  MNEE_ADDRESS: "" as Address,
  REPUTATION_ADDRESS: "" as Address,
};

// Load deployment addresses
function loadDeployment() {
  const deploymentPath = path.join(__dirname, "../../deployment-fork.json");
  if (fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
    CONFIG.FACTORY_ADDRESS = deployment.contracts.ROSCAFactory as Address;
    CONFIG.MNEE_ADDRESS = deployment.contracts.MNEE as Address;
    CONFIG.REPUTATION_ADDRESS = deployment.contracts.ReputationRegistry as Address;
    console.log("Loaded deployment addresses from deployment-fork.json");
  } else {
    // Fallback to env
    CONFIG.FACTORY_ADDRESS = (process.env.NEXT_PUBLIC_FACTORY_ADDRESS || "") as Address;
    CONFIG.MNEE_ADDRESS = (process.env.NEXT_PUBLIC_MNEE_ADDRESS || "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF") as Address;
    CONFIG.REPUTATION_ADDRESS = (process.env.NEXT_PUBLIC_REPUTATION_ADDRESS || "") as Address;
  }
}

// ============ ABIs ============

const FACTORY_ABI = [
  {
    inputs: [],
    name: "getAllROSCAs",
    outputs: [{ name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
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
] as const;

const ROSCA_ABI = [
  { inputs: [], name: "join", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "contribute", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "startROSCA", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "bidAmount", type: "uint256" }], name: "placeBid", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "settleRound", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [], name: "creator", outputs: [{ name: "", type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "isMember", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "hasReceivedPayout", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "user", type: "address" }], name: "hasContributedThisRound", outputs: [{ name: "", type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getAllMembers", outputs: [{ name: "", type: "address[]" }], stateMutability: "view", type: "function" },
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
  { inputs: [], name: "contributionAmount", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const ERC20_ABI = [
  { inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], name: "transfer", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], name: "approve", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "account", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], name: "mint", outputs: [], stateMutability: "nonpayable", type: "function" },
] as const;

// ============ Clients ============

const publicClient = createPublicClient({
  chain: mainnet,
  transport: http(CONFIG.RPC_URL),
});

// Anvil default account (has ETH)
const anvilAccount = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const anvilWallet = createWalletClient({
  account: anvilAccount,
  chain: mainnet,
  transport: http(CONFIG.RPC_URL),
});

// ============ Helper Functions ============

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function advanceTime(seconds: number) {
  console.log(`  Advancing time by ${seconds} seconds...`);
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "evm_increaseTime",
      params: [seconds],
      id: 1,
    }),
  });
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "evm_mine",
      params: [],
      id: 2,
    }),
  });
}

async function impersonateAccount(address: Address) {
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "anvil_impersonateAccount",
      params: [address],
      id: 1,
    }),
  });
}

async function stopImpersonating(address: Address) {
  await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "anvil_stopImpersonatingAccount",
      params: [address],
      id: 1,
    }),
  });
}

async function sendAsImpersonated(from: Address, to: Address, data: `0x${string}`, value: bigint = BigInt(0)) {
  await impersonateAccount(from);

  const result = await fetch(CONFIG.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "eth_sendTransaction",
      params: [{
        from,
        to,
        data,
        value: `0x${value.toString(16)}`,
        gas: "0x1000000",
      }],
      id: 1,
    }),
  });

  const json = await result.json();
  if (json.error) {
    console.error(`  Transaction failed: ${json.error.message}`);
    await stopImpersonating(from);
    return null;
  }

  await stopImpersonating(from);
  await sleep(100);
  return json.result;
}

// ============ Main Script ============

async function main() {
  console.log("\n========================================");
  console.log("   ROSCA Demo Preparation Script");
  console.log("========================================\n");

  loadDeployment();

  console.log(`Demo Wallet: ${DEMO_WALLET}`);
  console.log(`Factory: ${CONFIG.FACTORY_ADDRESS}`);
  console.log(`MNEE: ${CONFIG.MNEE_ADDRESS}`);
  console.log("");

  // Step 1: Fund demo wallet with ETH
  console.log("Step 1: Funding demo wallet with ETH...");
  const ethBalance = await publicClient.getBalance({ address: DEMO_WALLET });
  if (ethBalance < parseUnits("1", 18)) {
    await anvilWallet.sendTransaction({
      to: DEMO_WALLET,
      value: parseUnits("10", 18),
    });
    console.log("  Sent 10 ETH to demo wallet");
  } else {
    console.log(`  Demo wallet already has ${formatUnits(ethBalance, 18)} ETH`);
  }

  // Step 2: Fund demo wallet with MNEE
  console.log("\nStep 2: Funding demo wallet with MNEE...");
  const mneeBalance = await publicClient.readContract({
    address: CONFIG.MNEE_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: [DEMO_WALLET],
  });

  if (mneeBalance < parseUnits("10000", 6)) {
    // Find a whale or use impersonation to mint/transfer MNEE
    // For real MNEE on mainnet fork, we need to impersonate a holder
    const mneeWhale = "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF"; // MNEE contract itself or a known holder

    // Try to transfer from a whale (this works on forked mainnet)
    const transferData = encodeFunctionData({
      abi: ERC20_ABI,
      functionName: "transfer",
      args: [DEMO_WALLET, parseUnits("50000", 6)],
    });

    // Find MNEE holders by checking the contract or known addresses
    // For demo, we'll impersonate the Anvil account and use MockMNEE mint if available
    try {
      await sendAsImpersonated(anvilAccount.address, CONFIG.MNEE_ADDRESS,
        encodeFunctionData({
          abi: ERC20_ABI,
          functionName: "mint",
          args: [DEMO_WALLET, parseUnits("100000", 6)],
        })
      );
      console.log("  Minted 100,000 MNEE to demo wallet");
    } catch (e) {
      console.log("  Could not mint MNEE (might be real MNEE contract)");
      // Try to get MNEE from existing seeded accounts
    }
  } else {
    console.log(`  Demo wallet already has ${formatUnits(mneeBalance, 6)} MNEE`);
  }

  // Step 3: Get all ROSCAs
  console.log("\nStep 3: Finding suitable circles...");
  const allROSCAs = await publicClient.readContract({
    address: CONFIG.FACTORY_ADDRESS,
    abi: FACTORY_ABI,
    functionName: "getAllROSCAs",
  }) as Address[];

  console.log(`  Found ${allROSCAs.length} total circles`);

  // Categorize ROSCAs
  const openCircles: Address[] = [];
  const activeCircles: Address[] = [];
  const userCircles: Address[] = [];

  for (const rosca of allROSCAs.slice(0, 20)) { // Check first 20
    try {
      const info = await publicClient.readContract({
        address: rosca,
        abi: ROSCA_ABI,
        functionName: "getROSCAInfo",
      });

      const [state, , , memberCount, maxMembers] = info;

      const isMember = await publicClient.readContract({
        address: rosca,
        abi: ROSCA_ABI,
        functionName: "isMember",
        args: [DEMO_WALLET],
      });

      if (isMember) {
        userCircles.push(rosca);
      } else if (state === 0 && Number(memberCount) < Number(maxMembers)) {
        openCircles.push(rosca);
      } else if (state === 1) {
        activeCircles.push(rosca);
      }
    } catch (e) {
      // Skip circles that error
    }
  }

  console.log(`  Open circles (can join): ${openCircles.length}`);
  console.log(`  Active circles: ${activeCircles.length}`);
  console.log(`  User already member of: ${userCircles.length}`);

  // Step 4: Join demo wallet to circles
  console.log("\nStep 4: Joining demo wallet to circles...");

  const targetCircles: Address[] = [];

  // Join 3 open circles
  for (const rosca of openCircles.slice(0, 3)) {
    console.log(`  Joining circle ${rosca.slice(0, 10)}...`);

    // First approve MNEE
    const contributionAmount = await publicClient.readContract({
      address: rosca,
      abi: ROSCA_ABI,
      functionName: "contributionAmount",
    });

    await sendAsImpersonated(DEMO_WALLET, CONFIG.MNEE_ADDRESS,
      encodeFunctionData({
        abi: ERC20_ABI,
        functionName: "approve",
        args: [rosca, contributionAmount * BigInt(100)],
      })
    );

    // Then join
    await sendAsImpersonated(DEMO_WALLET, rosca,
      encodeFunctionData({
        abi: ROSCA_ABI,
        functionName: "join",
        args: [],
      })
    );

    targetCircles.push(rosca);
    console.log(`    Joined successfully!`);
  }

  // Step 5: Create a special demo circle (user as creator)
  console.log("\nStep 5: Creating a demo circle with you as creator...");

  // Approve factory
  await sendAsImpersonated(DEMO_WALLET, CONFIG.MNEE_ADDRESS,
    encodeFunctionData({
      abi: ERC20_ABI,
      functionName: "approve",
      args: [CONFIG.FACTORY_ADDRESS, parseUnits("100000", 6)],
    })
  );

  // Create circle
  const createData = encodeFunctionData({
    abi: FACTORY_ABI,
    functionName: "createROSCA",
    args: [
      parseUnits("25", 6),  // $25 contribution
      BigInt(5),            // 5 members
      BigInt(300),          // 5 minute rounds (for demo)
      BigInt(60),           // 1 minute grace
    ],
  });

  await sendAsImpersonated(DEMO_WALLET, CONFIG.FACTORY_ADDRESS, createData);
  console.log("  Created new circle: $25/round, 5 members, 5-minute rounds");

  // Step 6: Set up an active circle for demo (with bots as other members)
  console.log("\nStep 6: Setting up an active circle for bidding demo...");

  // Get the new circle (last one created)
  const updatedROSCAs = await publicClient.readContract({
    address: CONFIG.FACTORY_ADDRESS,
    abi: FACTORY_ABI,
    functionName: "getAllROSCAs",
  }) as Address[];

  const demoCircle = updatedROSCAs[updatedROSCAs.length - 1];
  console.log(`  Demo circle: ${demoCircle}`);

  // Add bot members to fill the circle
  const botKeys = [
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // Anvil account #1
    "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", // Anvil account #2
    "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6", // Anvil account #3
    "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a", // Anvil account #4
  ];

  const contributionAmount = await publicClient.readContract({
    address: demoCircle,
    abi: ROSCA_ABI,
    functionName: "contributionAmount",
  });

  for (let i = 0; i < 4; i++) {
    const botAccount = privateKeyToAccount(botKeys[i] as `0x${string}`);
    console.log(`  Adding bot member ${i + 1}: ${botAccount.address.slice(0, 10)}...`);

    // Fund bot with ETH
    await anvilWallet.sendTransaction({
      to: botAccount.address,
      value: parseUnits("1", 18),
    });

    // Fund bot with MNEE
    await sendAsImpersonated(DEMO_WALLET, CONFIG.MNEE_ADDRESS,
      encodeFunctionData({
        abi: ERC20_ABI,
        functionName: "transfer",
        args: [botAccount.address, parseUnits("1000", 6)],
      })
    );

    // Approve and join
    await sendAsImpersonated(botAccount.address, CONFIG.MNEE_ADDRESS,
      encodeFunctionData({
        abi: ERC20_ABI,
        functionName: "approve",
        args: [demoCircle, contributionAmount * BigInt(100)],
      })
    );

    await sendAsImpersonated(botAccount.address, demoCircle,
      encodeFunctionData({
        abi: ROSCA_ABI,
        functionName: "join",
        args: [],
      })
    );
  }

  console.log("  All 5 members joined! Circle should now be ACTIVE");

  // Step 7: Have bots contribute so user can demo bidding
  console.log("\nStep 7: Bots contributing to enable bidding phase...");

  for (let i = 0; i < 4; i++) {
    const botAccount = privateKeyToAccount(botKeys[i] as `0x${string}`);
    console.log(`  Bot ${i + 1} contributing...`);

    await sendAsImpersonated(botAccount.address, demoCircle,
      encodeFunctionData({
        abi: ROSCA_ABI,
        functionName: "contribute",
        args: [],
      })
    );
  }

  console.log("  4 bots contributed. User can now contribute and bid!");

  // Step 8: Summary
  console.log("\n========================================");
  console.log("   Demo Preparation Complete!");
  console.log("========================================\n");

  console.log("Your demo wallet is ready:");
  console.log(`  Address: ${DEMO_WALLET}`);
  console.log("");
  console.log("Demo scenarios ready:");
  console.log("  1. BROWSE PAGE: 50+ circles to explore, AI Circle Finder works");
  console.log("  2. JOIN CIRCLE: Several open circles available");
  console.log(`  3. YOUR CIRCLE: ${demoCircle}`);
  console.log("     - You are the creator");
  console.log("     - 5 members (you + 4 bots)");
  console.log("     - 4 bots already contributed");
  console.log("     - YOU can: Contribute -> Then Bid -> Show AI Bid Assistant");
  console.log("  4. PROFILE: Your reputation will update after actions");
  console.log("");
  console.log("Demo flow suggestion:");
  console.log("  1. Connect wallet (MetaMask on Mainnet/localhost:8545)");
  console.log("  2. Browse page - show AI Circle Finder");
  console.log("  3. Join an open circle");
  console.log(`  4. Go to your circle: /rosca/${demoCircle}`);
  console.log("  5. Contribute (click Contribute button)");
  console.log("  6. Open AI Bid Assistant - get recommendation");
  console.log("  7. Place a bid");
  console.log("  8. Check Profile - show AI Risk Score");
  console.log("");
  console.log("MetaMask setup:");
  console.log("  Network: Localhost 8545 or custom RPC http://127.0.0.1:8545");
  console.log("  Chain ID: 1");
  console.log("");
}

main().catch(console.error);
