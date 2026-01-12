/**
 * Deploy ROSCA contracts to a local Anvil fork of Ethereum mainnet.
 * 
 * For LOCAL DEMO: Deploys MockMNEE to give full control over token minting.
 * For PRODUCTION: Use the real MNEE token on mainnet or Sepolia.
 * 
 * Usage:
 *   1. Start Anvil fork: anvil --fork-url $MAINNET_RPC_URL --chain-id 1
 *   2. Run: node scripts/deploy-fork.js
 */

require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const BUILD_DIR = path.join(__dirname, "..", "build");

// For demo we deploy MockMNEE for full control
// Real MNEE on mainnet: 0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF
const USE_MOCK_MNEE = true;  // Set to false to use real mainnet MNEE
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

  // Load contract artifacts
  function loadContract(name) {
    const artifact = JSON.parse(
      fs.readFileSync(path.join(BUILD_DIR, `${name}.json`), "utf8")
    );
    return new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  }

  const deployedAddresses = {};
  let mneeAddress;

  if (USE_MOCK_MNEE) {
    // Deploy MockMNEE for local demo - gives us full control over minting
    console.log("1. Deploying MockMNEE for local demo...");
    const MockMNEE = loadContract("MockMNEE");
    const mockMnee = await MockMNEE.deploy();
    await mockMnee.waitForDeployment();
    mneeAddress = await mockMnee.getAddress();
    deployedAddresses.MNEE = mneeAddress;
    console.log("   ✓ MockMNEE deployed to:", mneeAddress);
    
    // Mint tokens to all Anvil accounts for testing
    console.log("   Minting tokens to test accounts...");
    const ANVIL_ACCOUNTS = [
      "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
      "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
      "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
      "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
      "0x976EA74026E726554dB657fA54763abd0C3a0aa9",
      "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955",
      "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f",
      "0xa0Ee7A142d267C1f36714E4a8F75612F20a79720",
    ];
    
    const mintAbi = ["function mint(address to, uint256 amount) external"];
    const mockMneeContract = new ethers.Contract(mneeAddress, mintAbi, wallet);
    const mintAmount = ethers.parseUnits("1000000", 18); // 1M MNEE each
    
    // Mint to all accounts (handle nonce sequentially)
    let nonce = await provider.getTransactionCount(wallet.address, "pending");
    for (const account of ANVIL_ACCOUNTS) {
      const tx = await mockMneeContract.mint(account, mintAmount, { nonce: nonce++ });
      await tx.wait();
    }
    console.log("   ✓ Minted 1M MNEE to", ANVIL_ACCOUNTS.length, "accounts");
  } else {
    // Use real MNEE on mainnet fork
    console.log("1. Verifying MNEE token on fork...");
    const mneeCode = await provider.getCode(MNEE_MAINNET_ADDRESS);
    if (mneeCode === "0x") {
      console.error("MNEE token not found! Make sure you're forking Ethereum mainnet.");
      process.exit(1);
    }
    mneeAddress = MNEE_MAINNET_ADDRESS;
    deployedAddresses.MNEE = mneeAddress;
    console.log("   ✓ MNEE token found at:", mneeAddress);
  }

  // 2. Deploy ReputationRegistry
  console.log("2. Deploying ReputationRegistry...");
  const ReputationRegistry = loadContract("ReputationRegistry");
  const reputationRegistry = await ReputationRegistry.deploy();
  await reputationRegistry.waitForDeployment();
  deployedAddresses.ReputationRegistry = await reputationRegistry.getAddress();
  console.log("   ✓ ReputationRegistry deployed to:", deployedAddresses.ReputationRegistry);

  // 3. Deploy ROSCAFactory
  console.log("3. Deploying ROSCAFactory...");
  const ROSCAFactory = loadContract("ROSCAFactory");
  const roscaFactory = await ROSCAFactory.deploy(
    mneeAddress,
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
    network: "anvil-fork",
    chainId: 1,
    deployer: wallet.address,
    timestamp: new Date().toISOString(),
    mneeNote: USE_MOCK_MNEE ? "Using MockMNEE for local demo" : "Using real MNEE mainnet contract",
    contracts: deployedAddresses,
  };
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

  // Also generate frontend env file
  const frontendEnvPath = path.join(__dirname, "..", "frontend", ".env.demo");
  const frontendEnv = `# Demo environment - Anvil fork
# Generated: ${new Date().toISOString()}

NEXT_PUBLIC_CHAIN_MODE=demo
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545

# MNEE contract (${USE_MOCK_MNEE ? 'MockMNEE for local demo' : 'Real mainnet MNEE'})
NEXT_PUBLIC_MNEE_ADDRESS=${mneeAddress}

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
  console.log("  MNEE:              ", mneeAddress, USE_MOCK_MNEE ? "(MockMNEE)" : "(mainnet)");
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
