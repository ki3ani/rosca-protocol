#!/usr/bin/env npx ts-node
// @ts-nocheck
/**
 * ROSCA Protocol Load Simulator
 *
 * Simulates multiple users interacting with the ROSCA protocol for testing.
 *
 * Usage:
 *   npx ts-node scripts/simulator.ts seed     # Create initial data
 *   npx ts-node scripts/simulator.ts live     # Run live simulation
 *   npx ts-node scripts/simulator.ts wallets  # Generate and fund bot wallets
 *   npx ts-node scripts/simulator.ts status   # Check current state
 */

import {
  createWalletClient,
  createPublicClient,
  http,
  parseEther,
  formatUnits,
  type WalletClient,
  type PublicClient,
  type Account,
  type Chain,
} from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import * as fs from 'fs';
import * as path from 'path';
import {
  CONFIG,
  MockMNEE_ABI,
  ROSCAFactory_ABI,
  ROSCA_ABI,
} from './config';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
};

const log = {
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  success: (msg: string) => console.log(`${colors.green}[SUCCESS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  error: (msg: string) => console.log(`${colors.red}[ERROR]${colors.reset} ${msg}`),
  action: (bot: string, msg: string) => console.log(`${colors.cyan}[${bot}]${colors.reset} ${msg}`),
  tx: (hash: string) => console.log(`${colors.magenta}  -> TX:${colors.reset} ${hash}`),
};

// Bot wallet storage
interface BotWallet {
  name: string;
  address: string;
  privateKey: string;
}

const WALLETS_FILE = path.join(__dirname, '.bot-wallets.json');

// ============================================
// Wallet Management
// ============================================

function loadWallets(): BotWallet[] {
  if (fs.existsSync(WALLETS_FILE)) {
    return JSON.parse(fs.readFileSync(WALLETS_FILE, 'utf-8'));
  }
  return [];
}

function saveWallets(wallets: BotWallet[]): void {
  fs.writeFileSync(WALLETS_FILE, JSON.stringify(wallets, null, 2));
}

function generateBotWallets(count: number): BotWallet[] {
  const botNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry', 'Ivy', 'Jack'];
  const wallets: BotWallet[] = [];

  for (let i = 0; i < count; i++) {
    const privateKey = generatePrivateKey();
    const account = privateKeyToAccount(privateKey);
    wallets.push({
      name: botNames[i] || `Bot${i + 1}`,
      address: account.address,
      privateKey,
    });
  }

  return wallets;
}

// ============================================
// Blockchain Clients
// ============================================

function getPublicClient(): PublicClient {
  return createPublicClient({
    chain: sepolia,
    transport: http(CONFIG.RPC_URL),
  });
}

function getWalletClient(privateKey: `0x${string}`): WalletClient {
  const account = privateKeyToAccount(privateKey);
  return createWalletClient({
    account,
    chain: sepolia,
    transport: http(CONFIG.RPC_URL),
  });
}

// ============================================
// Helper Functions
// ============================================

function randomBigInt(min: bigint, max: bigint): bigint {
  const range = max - min;
  const randomFactor = BigInt(Math.floor(Math.random() * Number(range)));
  return min + randomFactor;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function formatMNEE(amount: bigint): string {
  return formatUnits(amount, 2);
}

// ============================================
// Contract Interactions
// ============================================

async function mintTokens(
  walletClient: WalletClient,
  publicClient: PublicClient,
  to: `0x${string}`,
  amount: bigint
): Promise<void> {
  const hash = await walletClient.writeContract({
    address: CONFIG.contracts.MockMNEE,
    abi: MockMNEE_ABI,
    functionName: 'mintTokens',
    args: [to, amount],
    chain: sepolia,
  });
  log.tx(hash);
  await publicClient.waitForTransactionReceipt({ hash });
}

async function approveTokens(
  walletClient: WalletClient,
  publicClient: PublicClient,
  spender: `0x${string}`,
  amount: bigint
): Promise<void> {
  const hash = await walletClient.writeContract({
    address: CONFIG.contracts.MockMNEE,
    abi: MockMNEE_ABI,
    functionName: 'approve',
    args: [spender, amount],
    chain: sepolia,
  });
  log.tx(hash);
  await publicClient.waitForTransactionReceipt({ hash });
}

async function getTokenBalance(
  publicClient: PublicClient,
  address: `0x${string}`
): Promise<bigint> {
  return await publicClient.readContract({
    address: CONFIG.contracts.MockMNEE,
    abi: MockMNEE_ABI,
    functionName: 'balanceOf',
    args: [address],
  }) as bigint;
}

async function createROSCA(
  walletClient: WalletClient,
  publicClient: PublicClient,
  contributionAmount: bigint,
  maxMembers: number
): Promise<`0x${string}`> {
  const hash = await walletClient.writeContract({
    address: CONFIG.contracts.ROSCAFactory,
    abi: ROSCAFactory_ABI,
    functionName: 'createROSCA',
    args: [
      contributionAmount,
      BigInt(maxMembers),
      BigInt(CONFIG.simulation.roundDuration),
      BigInt(CONFIG.simulation.gracePeriod),
    ],
    chain: sepolia,
  });
  log.tx(hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  // Parse logs to get ROSCA address
  // The ROSCACreated event is emitted with the rosca address
  const roscaCreatedLog = receipt.logs.find(log =>
    log.address.toLowerCase() === CONFIG.contracts.ROSCAFactory.toLowerCase()
  );

  if (roscaCreatedLog && roscaCreatedLog.topics[1]) {
    // First indexed param is the rosca address
    return `0x${roscaCreatedLog.topics[1].slice(26)}` as `0x${string}`;
  }

  throw new Error('Failed to parse ROSCA address from logs');
}

async function getAllROSCAs(publicClient: PublicClient): Promise<`0x${string}`[]> {
  return await publicClient.readContract({
    address: CONFIG.contracts.ROSCAFactory,
    abi: ROSCAFactory_ABI,
    functionName: 'getAllROSCAs',
  }) as `0x${string}`[];
}

async function getJoinableROSCAs(publicClient: PublicClient): Promise<`0x${string}`[]> {
  return await publicClient.readContract({
    address: CONFIG.contracts.ROSCAFactory,
    abi: ROSCAFactory_ABI,
    functionName: 'getJoinableROSCAs',
  }) as `0x${string}`[];
}

async function getROSCAInfo(publicClient: PublicClient, roscaAddress: `0x${string}`) {
  const info = await publicClient.readContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'getROSCAInfo',
  }) as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];

  return {
    state: info[0],
    currentRound: info[1],
    totalRounds: info[2],
    memberCount: info[3],
    maxMembers: info[4],
    contributionAmount: info[5],
    potentialPot: info[6],
  };
}

async function isMember(
  publicClient: PublicClient,
  roscaAddress: `0x${string}`,
  userAddress: `0x${string}`
): Promise<boolean> {
  return await publicClient.readContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'isMember',
    args: [userAddress],
  }) as boolean;
}

async function joinROSCA(
  walletClient: WalletClient,
  publicClient: PublicClient,
  roscaAddress: `0x${string}`
): Promise<void> {
  const hash = await walletClient.writeContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'join',
    chain: sepolia,
  });
  log.tx(hash);
  await publicClient.waitForTransactionReceipt({ hash });
}

async function contribute(
  walletClient: WalletClient,
  publicClient: PublicClient,
  roscaAddress: `0x${string}`
): Promise<void> {
  const hash = await walletClient.writeContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'contribute',
    chain: sepolia,
  });
  log.tx(hash);
  await publicClient.waitForTransactionReceipt({ hash });
}

async function placeBid(
  walletClient: WalletClient,
  publicClient: PublicClient,
  roscaAddress: `0x${string}`,
  bidAmount: bigint
): Promise<void> {
  const hash = await walletClient.writeContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'placeBid',
    args: [bidAmount],
    chain: sepolia,
  });
  log.tx(hash);
  await publicClient.waitForTransactionReceipt({ hash });
}

async function hasContributed(
  publicClient: PublicClient,
  roscaAddress: `0x${string}`,
  userAddress: `0x${string}`
): Promise<boolean> {
  return await publicClient.readContract({
    address: roscaAddress,
    abi: ROSCA_ABI,
    functionName: 'hasUserContributed',
    args: [userAddress],
  }) as boolean;
}

// ============================================
// Commands
// ============================================

async function cmdWallets(): Promise<void> {
  console.log('\n' + colors.bright + '=== Generating Bot Wallets ===' + colors.reset + '\n');

  let wallets = loadWallets();

  if (wallets.length > 0) {
    log.warn(`Found ${wallets.length} existing wallets. Delete ${WALLETS_FILE} to regenerate.`);
    console.log('\nExisting wallets:');
    wallets.forEach(w => {
      console.log(`  ${colors.cyan}${w.name}${colors.reset}: ${w.address}`);
    });
    return;
  }

  wallets = generateBotWallets(CONFIG.simulation.numBots);
  saveWallets(wallets);

  log.success(`Generated ${wallets.length} bot wallets!\n`);

  console.log('Bot wallets (SAVE THESE - needed for funding):');
  console.log('─'.repeat(60));
  wallets.forEach(w => {
    console.log(`${colors.cyan}${w.name}${colors.reset}`);
    console.log(`  Address: ${w.address}`);
    console.log(`  Private Key: ${w.privateKey}`);
    console.log('');
  });

  console.log(colors.yellow + '\nIMPORTANT: Fund these wallets with Sepolia ETH!' + colors.reset);
  console.log('Get ETH from: https://sepoliafaucet.com/\n');
}

async function cmdSeed(): Promise<void> {
  console.log('\n' + colors.bright + '=== Seeding ROSCA Data ===' + colors.reset + '\n');

  const wallets = loadWallets();
  if (wallets.length === 0) {
    log.error('No bot wallets found. Run: npx ts-node scripts/simulator.ts wallets');
    return;
  }

  const publicClient = getPublicClient();

  // Check ETH balances
  log.info('Checking ETH balances...');
  for (const wallet of wallets) {
    const balance = await publicClient.getBalance({ address: wallet.address as `0x${string}` });
    if (balance === 0n) {
      log.error(`${wallet.name} has no ETH! Fund: ${wallet.address}`);
      return;
    }
    log.success(`${wallet.name}: ${formatUnits(balance, 18)} ETH`);
  }

  // Mint MNEE tokens to all bots
  log.info('\nMinting MNEE tokens to bots...');
  const funderWallet = getWalletClient(wallets[0].privateKey as `0x${string}`);

  for (const wallet of wallets) {
    const currentBalance = await getTokenBalance(publicClient, wallet.address as `0x${string}`);
    if (currentBalance < CONFIG.simulation.tokensPerBot) {
      log.action(wallet.name, `Minting ${formatMNEE(CONFIG.simulation.tokensPerBot)} MNEE...`);
      await mintTokens(
        funderWallet,
        publicClient,
        wallet.address as `0x${string}`,
        CONFIG.simulation.tokensPerBot
      );
    } else {
      log.info(`${wallet.name} already has ${formatMNEE(currentBalance)} MNEE`);
    }
  }

  // Approve factory for all bots
  log.info('\nApproving token spending...');
  for (const wallet of wallets) {
    const walletClient = getWalletClient(wallet.privateKey as `0x${string}`);
    log.action(wallet.name, 'Approving ROSCAFactory...');
    await approveTokens(
      walletClient,
      publicClient,
      CONFIG.contracts.ROSCAFactory,
      CONFIG.simulation.tokensPerBot * 10n // Approve plenty
    );
  }

  // Create ROSCAs with different configurations
  log.info('\nCreating sample ROSCAs...');

  const roscaConfigs = [
    { contribution: 25_00n, members: 3, creator: wallets[0] },  // Small circle
    { contribution: 50_00n, members: 4, creator: wallets[1] },  // Medium circle
    { contribution: 100_00n, members: 5, creator: wallets[2] }, // Large circle
  ];

  const createdROSCAs: `0x${string}`[] = [];

  for (const config of roscaConfigs) {
    const walletClient = getWalletClient(config.creator.privateKey as `0x${string}`);
    log.action(config.creator.name, `Creating ROSCA: ${formatMNEE(config.contribution)} MNEE x ${config.members} members`);

    try {
      const roscaAddress = await createROSCA(
        walletClient,
        publicClient,
        config.contribution,
        config.members
      );
      createdROSCAs.push(roscaAddress);
      log.success(`Created ROSCA: ${roscaAddress}`);
    } catch (error: any) {
      log.error(`Failed to create ROSCA: ${error.message}`);
    }
  }

  // Have other bots join the ROSCAs
  log.info('\nBots joining ROSCAs...');

  for (const roscaAddress of createdROSCAs) {
    const info = await getROSCAInfo(publicClient, roscaAddress);
    const spotsAvailable = Number(info.maxMembers) - Number(info.memberCount);

    // Random bots join (not the creator)
    const joiningBots = wallets
      .slice(1)
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(spotsAvailable, 2)); // Join up to 2 bots per ROSCA

    for (const bot of joiningBots) {
      const isAlreadyMember = await isMember(publicClient, roscaAddress, bot.address as `0x${string}`);
      if (!isAlreadyMember) {
        const walletClient = getWalletClient(bot.privateKey as `0x${string}`);

        // Approve the ROSCA contract for collateral + contributions
        log.action(bot.name, `Approving ROSCA ${roscaAddress.slice(0, 10)}...`);
        await approveTokens(walletClient, publicClient, roscaAddress, CONFIG.simulation.tokensPerBot);

        log.action(bot.name, `Joining ROSCA ${roscaAddress.slice(0, 10)}...`);
        try {
          await joinROSCA(walletClient, publicClient, roscaAddress);
          log.success(`${bot.name} joined!`);
        } catch (error: any) {
          log.error(`${bot.name} failed to join: ${error.message}`);
        }
      }
    }
  }

  console.log('\n' + colors.green + colors.bright + '=== Seeding Complete! ===' + colors.reset);
  console.log(`\nCreated ${createdROSCAs.length} ROSCAs:`);
  createdROSCAs.forEach((addr, i) => {
    console.log(`  ${i + 1}. ${addr}`);
  });
  console.log('\nView them at: http://localhost:3000/browse\n');
}

async function cmdLive(): Promise<void> {
  console.log('\n' + colors.bright + '=== Starting Live Simulation ===' + colors.reset + '\n');
  console.log('Press Ctrl+C to stop\n');

  const wallets = loadWallets();
  if (wallets.length === 0) {
    log.error('No bot wallets found. Run the seed command first.');
    return;
  }

  const publicClient = getPublicClient();

  // Main simulation loop
  while (true) {
    try {
      // Get all joinable ROSCAs
      const joinableROSCAs = await getJoinableROSCAs(publicClient);
      const allROSCAs = await getAllROSCAs(publicClient);

      log.info(`Found ${allROSCAs.length} total ROSCAs, ${joinableROSCAs.length} joinable`);

      // Random bot performs an action
      const bot = wallets[randomInt(0, wallets.length - 1)];
      const walletClient = getWalletClient(bot.privateKey as `0x${string}`);

      // Decide action based on state
      const action = randomInt(1, 10);

      if (action <= 3 && joinableROSCAs.length > 0) {
        // Try to join a random ROSCA
        const roscaAddress = joinableROSCAs[randomInt(0, joinableROSCAs.length - 1)];
        const isAlreadyMember = await isMember(publicClient, roscaAddress, bot.address as `0x${string}`);

        if (!isAlreadyMember) {
          log.action(bot.name, `Attempting to join ROSCA ${roscaAddress.slice(0, 10)}...`);
          try {
            await approveTokens(walletClient, publicClient, roscaAddress, CONFIG.simulation.tokensPerBot);
            await joinROSCA(walletClient, publicClient, roscaAddress);
            log.success(`${bot.name} joined ROSCA!`);
          } catch (error: any) {
            log.warn(`${bot.name} couldn't join: ${error.shortMessage || error.message}`);
          }
        }
      } else if (action <= 6 && allROSCAs.length > 0) {
        // Try to contribute to a ROSCA
        const roscaAddress = allROSCAs[randomInt(0, allROSCAs.length - 1)];
        const info = await getROSCAInfo(publicClient, roscaAddress);

        if (info.state === 1) { // Active
          const isRoscaMember = await isMember(publicClient, roscaAddress, bot.address as `0x${string}`);
          const hasAlreadyContributed = await hasContributed(publicClient, roscaAddress, bot.address as `0x${string}`);

          if (isRoscaMember && !hasAlreadyContributed) {
            log.action(bot.name, `Contributing to ROSCA ${roscaAddress.slice(0, 10)}...`);
            try {
              await contribute(walletClient, publicClient, roscaAddress);
              log.success(`${bot.name} contributed ${formatMNEE(info.contributionAmount)} MNEE!`);
            } catch (error: any) {
              log.warn(`${bot.name} couldn't contribute: ${error.shortMessage || error.message}`);
            }
          }
        }
      } else if (action <= 8 && allROSCAs.length > 0) {
        // Try to place a bid
        const roscaAddress = allROSCAs[randomInt(0, allROSCAs.length - 1)];
        const info = await getROSCAInfo(publicClient, roscaAddress);

        if (info.state === 1) { // Active
          const isRoscaMember = await isMember(publicClient, roscaAddress, bot.address as `0x${string}`);

          if (isRoscaMember) {
            // Random bid between 0 and pot
            const bidAmount = randomBigInt(0n, info.potentialPot / 2n);
            log.action(bot.name, `Placing bid of ${formatMNEE(bidAmount)} MNEE...`);
            try {
              await placeBid(walletClient, publicClient, roscaAddress, bidAmount);
              log.success(`${bot.name} placed bid!`);
            } catch (error: any) {
              log.warn(`${bot.name} couldn't bid: ${error.shortMessage || error.message}`);
            }
          }
        }
      } else {
        // Create a new ROSCA (rare)
        const contribution = randomBigInt(
          CONFIG.simulation.contributionRange.min,
          CONFIG.simulation.contributionRange.max
        );
        const maxMembers = randomInt(
          CONFIG.simulation.maxMembersRange.min,
          CONFIG.simulation.maxMembersRange.max
        );

        log.action(bot.name, `Creating new ROSCA: ${formatMNEE(contribution)} MNEE x ${maxMembers} members...`);
        try {
          const roscaAddress = await createROSCA(walletClient, publicClient, contribution, maxMembers);
          log.success(`${bot.name} created ROSCA: ${roscaAddress}`);
        } catch (error: any) {
          log.warn(`${bot.name} couldn't create ROSCA: ${error.shortMessage || error.message}`);
        }
      }
    } catch (error: any) {
      log.error(`Simulation error: ${error.message}`);
    }

    // Wait before next action
    log.info(`Waiting ${CONFIG.simulation.actionInterval / 1000}s before next action...\n`);
    await sleep(CONFIG.simulation.actionInterval);
  }
}

async function cmdFund(): Promise<void> {
  console.log('\n' + colors.bright + '=== Distributing ETH to Bots ===' + colors.reset + '\n');

  const wallets = loadWallets();
  if (wallets.length === 0) {
    log.error('No bot wallets found. Run: npm run sim:wallets');
    return;
  }

  const publicClient = getPublicClient();
  const alice = wallets[0];
  const aliceBalance = await publicClient.getBalance({ address: alice.address as `0x${string}` });

  console.log(`${colors.cyan}Funder:${colors.reset} ${alice.name} (${alice.address})`);
  console.log(`${colors.cyan}Balance:${colors.reset} ${formatUnits(aliceBalance, 18)} ETH\n`);

  const ethPerBot = parseEther('0.01'); // 0.01 ETH per bot
  const totalNeeded = ethPerBot * BigInt(wallets.length - 1);

  if (aliceBalance < totalNeeded + parseEther('0.005')) {
    log.error(`${alice.name} needs at least ${formatUnits(totalNeeded + parseEther('0.01'), 18)} ETH`);
    console.log(`\n${colors.yellow}Fund Alice with Sepolia ETH:${colors.reset}`);
    console.log(`  Address: ${alice.address}`);
    console.log(`  Faucet:  https://sepoliafaucet.com/`);
    console.log(`  Amount:  ~0.1 ETH recommended\n`);
    return;
  }

  const aliceClient = getWalletClient(alice.privateKey as `0x${string}`);

  // Send ETH to each other bot
  for (const bot of wallets.slice(1)) {
    const currentBalance = await publicClient.getBalance({ address: bot.address as `0x${string}` });

    if (currentBalance >= ethPerBot) {
      log.info(`${bot.name} already has ${formatUnits(currentBalance, 18)} ETH - skipping`);
      continue;
    }

    log.action(alice.name, `Sending 0.01 ETH to ${bot.name}...`);
    try {
      const hash = await aliceClient.sendTransaction({
        to: bot.address as `0x${string}`,
        value: ethPerBot,
        chain: sepolia,
      });
      log.tx(hash);
      await publicClient.waitForTransactionReceipt({ hash });
      log.success(`${bot.name} funded!`);
    } catch (error: any) {
      log.error(`Failed to fund ${bot.name}: ${error.shortMessage || error.message}`);
    }
  }

  // Show final balances
  console.log(`\n${colors.green}${colors.bright}=== Funding Complete! ===${colors.reset}\n`);
  console.log('Bot balances:');
  for (const wallet of wallets) {
    const balance = await publicClient.getBalance({ address: wallet.address as `0x${string}` });
    const status = balance > 0n ? colors.green + '✓' : colors.red + '✗';
    console.log(`  ${status}${colors.reset} ${wallet.name}: ${formatUnits(balance, 18)} ETH`);
  }
  console.log(`\nNext step: ${colors.cyan}npm run sim:seed${colors.reset}\n`);
}

async function cmdStatus(): Promise<void> {
  console.log('\n' + colors.bright + '=== ROSCA Protocol Status ===' + colors.reset + '\n');

  const publicClient = getPublicClient();
  const wallets = loadWallets();

  // Get all ROSCAs
  const allROSCAs = await getAllROSCAs(publicClient);
  console.log(`${colors.cyan}Total ROSCAs:${colors.reset} ${allROSCAs.length}\n`);

  const stateLabels = ['Pending', 'Active', 'Completed', 'Cancelled'];

  for (const roscaAddress of allROSCAs) {
    const info = await getROSCAInfo(publicClient, roscaAddress);
    console.log(`${colors.bright}ROSCA: ${roscaAddress}${colors.reset}`);
    console.log(`  State: ${stateLabels[info.state]}`);
    console.log(`  Members: ${info.memberCount}/${info.maxMembers}`);
    console.log(`  Contribution: ${formatMNEE(info.contributionAmount)} MNEE`);
    console.log(`  Pot: ${formatMNEE(info.potentialPot)} MNEE`);
    console.log(`  Round: ${info.currentRound}/${info.totalRounds}`);
    console.log('');
  }

  if (wallets.length > 0) {
    console.log(`${colors.cyan}Bot Wallets:${colors.reset}`);
    for (const wallet of wallets) {
      const ethBalance = await publicClient.getBalance({ address: wallet.address as `0x${string}` });
      const mneeBalance = await getTokenBalance(publicClient, wallet.address as `0x${string}`);
      console.log(`  ${wallet.name}: ${formatUnits(ethBalance, 18)} ETH, ${formatMNEE(mneeBalance)} MNEE`);
    }
  }
}

// ============================================
// Main
// ============================================

async function main(): Promise<void> {
  const command = process.argv[2];

  console.log(colors.bright + colors.magenta);
  console.log('╔═══════════════════════════════════════╗');
  console.log('║     ROSCA Protocol Load Simulator     ║');
  console.log('╚═══════════════════════════════════════╝');
  console.log(colors.reset);

  switch (command) {
    case 'wallets':
      await cmdWallets();
      break;
    case 'fund':
      await cmdFund();
      break;
    case 'seed':
      await cmdSeed();
      break;
    case 'live':
      await cmdLive();
      break;
    case 'status':
      await cmdStatus();
      break;
    default:
      console.log('Usage:');
      console.log('  npm run sim:wallets  - Generate bot wallets');
      console.log('  npm run sim:fund     - Distribute ETH from Alice to other bots');
      console.log('  npm run sim:seed     - Seed initial ROSCAs and mint tokens');
      console.log('  npm run sim:live     - Run live simulation');
      console.log('  npm run sim:status   - Check current state');
      console.log('');
      console.log('Steps:');
      console.log('  1. Run "sim:wallets" to generate bot addresses');
      console.log('  2. Fund ONLY Alice with ~0.1 ETH from https://sepoliafaucet.com/');
      console.log('  3. Run "sim:fund" to distribute ETH to other bots');
      console.log('  4. Run "sim:seed" to create ROSCAs and mint tokens');
      console.log('  5. Run "sim:live" for continuous simulation');
  }
}

main().catch(console.error);
