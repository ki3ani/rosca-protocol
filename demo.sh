#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail() {
  echo "[demo] $1" >&2
  exit 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "Missing required command: $1"
}

echo "[demo] Checking prerequisites..."
require_cmd node
require_cmd npm
require_cmd anvil

# Load local env (kept out of git via .gitignore)
if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${ROOT_DIR}/.env"
  set +a
fi

if [[ -z "${MAINNET_RPC_URL:-}" ]]; then
  fail "MAINNET_RPC_URL is not set. Example: export MAINNET_RPC_URL='https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY'"
fi

ANVIL_HOST="${ANVIL_HOST:-127.0.0.1}"
ANVIL_PORT="${ANVIL_PORT:-8545}"
FORK_RPC_URL="http://${ANVIL_HOST}:${ANVIL_PORT}"

# Demo-friendly Anvil settings (override via env vars if needed)
ANVIL_ACCOUNTS="${ANVIL_ACCOUNTS:-20}"     # 20 funded accounts for multi-user demo
ANVIL_BALANCE="${ANVIL_BALANCE:-10000}"    # ETH per account
ANVIL_BLOCK_TIME="${ANVIL_BLOCK_TIME:-1}"  # 1 second blocks; speeds up time-dependent flows

export FORK_RPC_URL

echo "[demo] Starting Anvil mainnet fork on ${FORK_RPC_URL} (${ANVIL_ACCOUNTS} accounts, ${ANVIL_BLOCK_TIME}s blocks)..."
anvil \
  --fork-url "${MAINNET_RPC_URL}" \
  --chain-id 1 \
  --auto-impersonate \
  --accounts "${ANVIL_ACCOUNTS}" \
  --balance "${ANVIL_BALANCE}" \
  --block-time "${ANVIL_BLOCK_TIME}" \
  --host "${ANVIL_HOST}" \
  --port "${ANVIL_PORT}" \
  >/tmp/rosca-anvil.log 2>&1 &

ANVIL_PID="$!"
cleanup() {
  echo ""
  echo "[demo] Shutting down Anvil (pid ${ANVIL_PID})..."
  kill "${ANVIL_PID}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[demo] Waiting for Anvil to be ready..."
node <<'NODE'
const url = process.env.FORK_RPC_URL;
const deadline = Date.now() + 15000;
async function ping() {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!json?.result) throw new Error('No result');
}
(async () => {
  while (Date.now() < deadline) {
    try {
      await ping();
      process.exit(0);
    } catch {
      await new Promise(r => setTimeout(r, 250));
    }
  }
  process.exit(1);
})();
NODE

if [[ "$?" -ne 0 ]]; then
  fail "Anvil did not start. Check logs: /tmp/rosca-anvil.log"
fi

echo "[demo] Anvil ready! Accounts + private keys saved to: /tmp/rosca-anvil.log"
echo "[demo] Import private keys into MetaMask to simulate multiple users."

echo "[demo] Installing root deps (if needed)..."
cd "${ROOT_DIR}"
[[ -d node_modules ]] || npm install

echo "[demo] Compiling contracts (build/* artifacts)..."
npm run compile

echo "[demo] Deploying contracts to fork..."
node scripts/deploy-fork.js

echo "[demo] Installing frontend deps (if needed)..."
cd "${ROOT_DIR}/frontend"
[[ -d node_modules ]] || npm install

# IMPORTANT: copy env BEFORE seeding so seeder picks up MockMNEE address
if [[ -f ".env.demo" ]]; then
  cp .env.demo .env.local
  echo "[demo] Copied frontend/.env.demo -> frontend/.env.local"
else
  echo "[demo] frontend/.env.demo not found — using existing frontend/.env.local if present."
fi

echo "[demo] Seeding demo activity..."
npm run seed:demo

echo ""
echo "[demo] Open: http://localhost:3000"
echo "[demo] Anvil logs: /tmp/rosca-anvil.log"
echo ""

npm run dev
