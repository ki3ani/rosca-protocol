const solc = require("solc");
const fs = require("fs");
const path = require("path");

const CONTRACTS_DIR = path.join(__dirname, "..", "contracts");
const BUILD_DIR = path.join(__dirname, "..", "build");

// Create build directory
if (!fs.existsSync(BUILD_DIR)) {
  fs.mkdirSync(BUILD_DIR, { recursive: true });
}

// Read all contract files
function getContractSources() {
  const sources = {};

  function readDir(dir, prefix = "") {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);

      if (stat.isDirectory()) {
        readDir(filePath, prefix + file + "/");
      } else if (file.endsWith(".sol")) {
        const contractPath = prefix + file;
        sources[contractPath] = {
          content: fs.readFileSync(filePath, "utf8"),
        };
      }
    }
  }

  readDir(CONTRACTS_DIR);
  return sources;
}

// Import callback for resolving OpenZeppelin imports
function findImports(importPath) {
  // Handle OpenZeppelin imports
  if (importPath.startsWith("@openzeppelin/")) {
    const ozPath = path.join(
      __dirname,
      "..",
      "node_modules",
      importPath
    );
    if (fs.existsSync(ozPath)) {
      return { contents: fs.readFileSync(ozPath, "utf8") };
    }
  }

  // Handle local imports
  const localPath = path.join(CONTRACTS_DIR, importPath);
  if (fs.existsSync(localPath)) {
    return { contents: fs.readFileSync(localPath, "utf8") };
  }

  return { error: `File not found: ${importPath}` };
}

// Compile
console.log("Compiling contracts...\n");

const sources = getContractSources();
console.log("Found contracts:");
Object.keys(sources).forEach((s) => console.log(`  - ${s}`));
console.log("");

const input = {
  language: "Solidity",
  sources: sources,
  settings: {
    optimizer: {
      enabled: true,
      runs: 200,
    },
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"],
      },
    },
  },
};

const output = JSON.parse(
  solc.compile(JSON.stringify(input), { import: findImports })
);

// Check for errors
if (output.errors) {
  let hasError = false;
  output.errors.forEach((err) => {
    if (err.severity === "error") {
      hasError = true;
      console.error("ERROR:", err.formattedMessage);
    } else {
      console.warn("WARNING:", err.formattedMessage);
    }
  });
  if (hasError) {
    process.exit(1);
  }
}

// Write compiled contracts
console.log("\nCompiled contracts:");
for (const contractFile of Object.keys(output.contracts || {})) {
  for (const contractName of Object.keys(output.contracts[contractFile])) {
    const contract = output.contracts[contractFile][contractName];

    const artifact = {
      contractName,
      abi: contract.abi,
      bytecode: "0x" + contract.evm.bytecode.object,
      deployedBytecode: "0x" + contract.evm.deployedBytecode.object,
    };

    const outPath = path.join(BUILD_DIR, `${contractName}.json`);
    fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2));
    console.log(`  - ${contractName} -> build/${contractName}.json`);
  }
}

console.log("\nCompilation complete!");
