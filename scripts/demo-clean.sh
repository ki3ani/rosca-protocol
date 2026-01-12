#!/usr/bin/env bash
# Clean up demo artifacts for a fresh start
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "[clean] Stopping any running Anvil..."
pkill -f "^anvil(\s|$)" 2>/dev/null || true

echo "[clean] Removing generated artifacts..."

# Root level
rm -f "${ROOT_DIR}/deployment-fork.json"
rm -f /tmp/rosca-anvil.log

# Frontend generated files
rm -f "${ROOT_DIR}/frontend/public/seed/circles.json"
rm -f "${ROOT_DIR}/frontend/scripts/.bot-wallets.json"
rm -f "${ROOT_DIR}/frontend/.env.demo"
rm -f "${ROOT_DIR}/frontend/.env.local"

echo "[clean] Done! Ready for a fresh demo."
echo ""
echo "Next steps:"
echo "  1. export MAINNET_RPC_URL='https://...'"
echo "  2. bash demo.sh"
echo "  3. npm run demo:stage -- <stage>"
echo ""
echo "Available stages: empty, created, funded, mid-round, bidding, payout, completed"
