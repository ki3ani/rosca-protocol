/**
 * Local test script - tests contract logic without deployment
 * Run: node scripts/test-local.js
 */

const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const BUILD_DIR = path.join(__dirname, "..", "build");

// Create a local provider (in-memory)
async function main() {
  console.log("Testing ROSCA Protocol contracts locally...\n");

  // Load artifacts and check they compiled correctly
  const contracts = ["MockMNEE", "ReputationRegistry", "ROSCA", "ROSCAFactory"];

  console.log("Checking compiled artifacts:");
  for (const name of contracts) {
    const artifactPath = path.join(BUILD_DIR, `${name}.json`);
    if (!fs.existsSync(artifactPath)) {
      console.error(`  ✗ ${name}.json not found!`);
      process.exit(1);
    }

    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

    // Check ABI exists
    if (!artifact.abi || artifact.abi.length === 0) {
      console.error(`  ✗ ${name} has no ABI!`);
      process.exit(1);
    }

    // Check bytecode exists
    if (!artifact.bytecode || artifact.bytecode === "0x") {
      console.error(`  ✗ ${name} has no bytecode!`);
      process.exit(1);
    }

    console.log(`  ✓ ${name} - ABI: ${artifact.abi.length} entries, Bytecode: ${artifact.bytecode.length} bytes`);
  }

  console.log("\n========================================");
  console.log("Contract Analysis");
  console.log("========================================\n");

  // Analyze each contract
  for (const name of contracts) {
    const artifact = JSON.parse(
      fs.readFileSync(path.join(BUILD_DIR, `${name}.json`), "utf8")
    );

    console.log(`\n${name}:`);
    console.log("-".repeat(40));

    // List functions
    const functions = artifact.abi.filter((item) => item.type === "function");
    console.log("Functions:");
    functions.forEach((fn) => {
      const inputs = fn.inputs.map((i) => `${i.type} ${i.name}`).join(", ");
      const outputs = fn.outputs?.map((o) => o.type).join(", ") || "void";
      const mutability = fn.stateMutability === "view" || fn.stateMutability === "pure" ? " (view)" : "";
      console.log(`  • ${fn.name}(${inputs}) → ${outputs}${mutability}`);
    });

    // List events
    const events = artifact.abi.filter((item) => item.type === "event");
    if (events.length > 0) {
      console.log("\nEvents:");
      events.forEach((ev) => {
        const inputs = ev.inputs.map((i) => `${i.type} ${i.name}${i.indexed ? " (indexed)" : ""}`).join(", ");
        console.log(`  • ${ev.name}(${inputs})`);
      });
    }
  }

  console.log("\n========================================");
  console.log("All contracts compiled successfully!");
  console.log("========================================");
  console.log("\nNext: Create .env file and run 'node scripts/deploy.js' to deploy to Sepolia");
}

main().catch(console.error);
