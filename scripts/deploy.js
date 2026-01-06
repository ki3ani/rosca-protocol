require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const BUILD_DIR = path.join(__dirname, "..", "build");

async function main() {
  // Check for required env vars
  if (!process.env.SEPOLIA_RPC_URL || !process.env.PRIVATE_KEY) {
    console.error("Missing SEPOLIA_RPC_URL or PRIVATE_KEY in .env file");
    console.log("\nCreate a .env file with:");
    console.log("SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY");
    console.log("PRIVATE_KEY=your_private_key_without_0x");
    process.exit(1);
  }

  // Setup provider and wallet
  const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

  console.log("Deploying contracts with account:", wallet.address);

  const balance = await provider.getBalance(wallet.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH\n");

  if (balance === 0n) {
    console.error("Account has no ETH! Get some Sepolia ETH from a faucet.");
    process.exit(1);
  }

  // Load contract artifacts
  function loadContract(name) {
    const artifact = JSON.parse(
      fs.readFileSync(path.join(BUILD_DIR, `${name}.json`), "utf8")
    );
    return new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  }

  // Deploy contracts
  const deployedAddresses = {};

  // 1. Deploy MockMNEE
  console.log("1. Deploying MockMNEE...");
  const MockMNEE = loadContract("MockMNEE");
  const mockMNEE = await MockMNEE.deploy();
  await mockMNEE.waitForDeployment();
  deployedAddresses.MockMNEE = await mockMNEE.getAddress();
  console.log("   MockMNEE deployed to:", deployedAddresses.MockMNEE);

  // 2. Deploy ReputationRegistry
  console.log("2. Deploying ReputationRegistry...");
  const ReputationRegistry = loadContract("ReputationRegistry");
  const reputationRegistry = await ReputationRegistry.deploy();
  await reputationRegistry.waitForDeployment();
  deployedAddresses.ReputationRegistry = await reputationRegistry.getAddress();
  console.log("   ReputationRegistry deployed to:", deployedAddresses.ReputationRegistry);

  // 3. Deploy ROSCAFactory
  console.log("3. Deploying ROSCAFactory...");
  const ROSCAFactory = loadContract("ROSCAFactory");
  const roscaFactory = await ROSCAFactory.deploy(
    deployedAddresses.MockMNEE,
    deployedAddresses.ReputationRegistry
  );
  await roscaFactory.waitForDeployment();
  deployedAddresses.ROSCAFactory = await roscaFactory.getAddress();
  console.log("   ROSCAFactory deployed to:", deployedAddresses.ROSCAFactory);

  // 4. Transfer ReputationRegistry ownership to Factory
  console.log("4. Transferring ReputationRegistry ownership to Factory...");
  const repRegistry = new ethers.Contract(
    deployedAddresses.ReputationRegistry,
    ["function transferOwnership(address newOwner) external"],
    wallet
  );
  const tx = await repRegistry.transferOwnership(deployedAddresses.ROSCAFactory);
  await tx.wait();
  console.log("   Ownership transferred!");

  // Save deployment addresses
  const deploymentPath = path.join(__dirname, "..", "deployment.json");
  const deployment = {
    network: "sepolia",
    chainId: 11155111,
    deployer: wallet.address,
    timestamp: new Date().toISOString(),
    contracts: deployedAddresses,
  };
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  console.log("\n5. Deployment info saved to deployment.json");

  console.log("\n========================================");
  console.log("Deployment Complete!");
  console.log("========================================");
  console.log("\nContract Addresses:");
  console.log("  MockMNEE:          ", deployedAddresses.MockMNEE);
  console.log("  ReputationRegistry:", deployedAddresses.ReputationRegistry);
  console.log("  ROSCAFactory:      ", deployedAddresses.ROSCAFactory);
  console.log("\nNext steps:");
  console.log("  1. Verify contracts on Etherscan");
  console.log("  2. Mint test tokens: await mockMNEE.mintTokens(yourAddress, 10000)");
  console.log("  3. Update frontend with these addresses");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
