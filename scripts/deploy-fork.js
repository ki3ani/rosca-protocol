/**
 * Deploy ROSCA contracts to a local Anvil fork of Ethereum mainnet.
 * 
 * This script uses the REAL MNEE token on mainnet (0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF)
 * instead of deploying a mock, making it hackathon-compliant.
 * 
 * Usage:
 *   1. Start Anvil fork: anvil --fork-url $MAINNET_RPC_URL --chain-id 1 --auto-impersonate
 *   2. Run: node scripts/deploy-fork.js
 */

require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const BUILD_DIR = path.join(__dirname, "..", "build");

// Real MNEE token on Ethereum mainnet (hackathon requirement)
const MNEE_MAINNET_ADDRESS = "0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF";

async function main() {
  const RPC_URL = process.env.FORK_RPC_URL || "http://127.0.0.1:8545";
  
  // Setup provider and wallet (Anvil provides test accounts)
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  
  // Use the first Anvil default account (has 10000 ETH)
  // Default Anvil private key #0
  const ANVIL_PRIVATE_KEY = process.env.FORK_PRIVATE_KEY || 
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
  
  const wallet = new ethers.Wallet(ANVIL_PRIVATE_KEY, provider);

  console.log("========================================");
  console.log("Deploying to Anvil Fork of Ethereum Mainnet");
  console.log("========================================\n");
  console.log("RPC URL:", RPC_URL);
  console.log("Deployer:", wallet.address);

  const balance = await provider.getBalance(wallet.address);
  console.log("Balance:", ethers.formatEther(balance), "ETH\n");

  if (balance === 0n) {
    console.error("Account has no ETH! Make sure Anvil is running.");
    process.exit(1);
  }

  // Verify MNEE token exists on the fork
  console.log("1. Verifying MNEE token on fork...");
  const mneeCode = await provider.getCode(MNEE_MAINNET_ADDRESS);
  if (mneeCode === "0x") {
    console.error("MNEE token not found! Make sure you're forking Ethereum mainnet.");
    process.exit(1);
  }
  console.log("   ✓ MNEE token found at:", MNEE_MAINNET_ADDRESS);

  // Load contract artifacts
  function loadContract(name) {
    const artifact = JSON.parse(
      fs.readFileSync(path.join(BUILD_DIR, `${name}.json`), "utf8")
    );
    return new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  }

  const deployedAddresses = {
    MNEE: MNEE_MAINNET_ADDRESS, // Use real MNEE, not mock
  };

  // 2. Deploy ReputationRegistry
  console.log("2. Deploying ReputationRegistry...");
  const ReputationRegistry = loadContract("ReputationRegistry");
  const reputationRegistry = await ReputationRegistry.deploy();
  await reputationRegistry.waitForDeployment();
  deployedAddresses.ReputationRegistry = await reputationRegistry.getAddress();
  console.log("   ✓ ReputationRegistry deployed to:", deployedAddresses.ReputationRegistry);

  // 3. Deploy ROSCAFactory (using real MNEE address)
  console.log("3. Deploying ROSCAFactory...");
  const ROSCAFactory = loadContract("ROSCAFactory");
  const roscaFactory = await ROSCAFactory.deploy(
    MNEE_MAINNET_ADDRESS,
    deployedAddresses.ReputationRegistry
  );
  await roscaFactory.waitForDeployment();
  deployedAddresses.ROSCAFactory = await roscaFactory.getAddress();
  console.log("   ✓ ROSCAFactory deployed to:", deployedAddresses.ROSCAFactory);

  // 4. Transfer ReputationRegistry ownership to Factory
  console.log("4. Transferring ReputationRegistry ownership to Factory...");
  const repRegistry = new ethers.Contract(
    deployedAddresses.ReputationRegistry,
    ["function transferOwnership(address newOwner) external"],
    wallet
  );
  const tx = await repRegistry.transferOwnership(deployedAddresses.ROSCAFactory);
  await tx.wait();
  console.log("   ✓ Ownership transferred!");

  // Save deployment addresses
  const deploymentPath = path.join(__dirname, "..", "deployment-fork.json");
  const deployment = {
    network: "anvil-mainnet-fork",
    chainId: 1,
    deployer: wallet.address,
    timestamp: new Date().toISOString(),
    mneeNote: "Using real MNEE mainnet contract (hackathon requirement)",
    contracts: deployedAddresses,
  };
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  // Also generate frontend env file
  const frontendEnvPath = path.join(__dirname, "..", "frontend", ".env.demo");
  const frontendEnv = `# Demo environment - Anvil fork of Ethereum mainnet
# Generated: ${new Date().toISOString()}

NEXT_PUBLIC_CHAIN_MODE=demo
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545

# Real MNEE mainnet contract (hackathon requirement)
NEXT_PUBLIC_MNEE_ADDRESS=${MNEE_MAINNET_ADDRESS}

# Deployed on fork
NEXT_PUBLIC_REPUTATION_ADDRESS=${deployedAddresses.ReputationRegistry}
NEXT_PUBLIC_FACTORY_ADDRESS=${deployedAddresses.ROSCAFactory}

# AI settings (mock for demo, or use real credentials)
AI_PROVIDER=mock
`;
  fs.writeFileSync(frontendEnvPath, frontendEnv);

  console.log("\n========================================");
  console.log("Deployment Complete!");
  console.log("========================================");
  console.log("\nContract Addresses:");
  console.log("  MNEE (mainnet):    ", MNEE_MAINNET_ADDRESS);
  console.log("  ReputationRegistry:", deployedAddresses.ReputationRegistry);
  console.log("  ROSCAFactory:      ", deployedAddresses.ROSCAFactory);
  console.log("\nFiles created:");
  console.log("  - deployment-fork.json");
  console.log("  - frontend/.env.demo");
  console.log("\nNext steps:");
  console.log("  1. Run seeder: cd frontend && npm run seed:demo");
  console.log("  2. Start frontend: cd frontend && cp .env.demo .env.local && npm run dev");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
