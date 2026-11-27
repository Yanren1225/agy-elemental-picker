#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_NAME="elemental-picker"
TARGET_DIR="${HOME}/.gemini/config/plugins/${PLUGIN_NAME}"

find_node() {
  local candidates=()
  if command -v node >/dev/null 2>&1; then
    candidates+=("$(command -v node)")
  fi
  candidates+=("/opt/homebrew/bin/node" "/usr/local/bin/node")

  if [ -d "${HOME}/.nvm/versions/node" ]; then
    while IFS= read -r p; do
      candidates+=("$p")
    done < <(ls -1d "${HOME}/.nvm/versions/node"/v*/bin/node 2>/dev/null | sort -Vr)
  fi
  if [ -x "${HOME}/.volta/bin/node" ]; then
    candidates+=("${HOME}/.volta/bin/node")
  fi

  local best=""
  for bin in "${candidates[@]}"; do
    [ -x "$bin" ] || continue
    local major
    major="$("$bin" -p 'Number(process.versions.node.split(".")[0])' 2>/dev/null || echo 0)"
    if [ "${major:-0}" -ge 22 ]; then
      echo "$bin"
      return 0
    fi
    if [ -z "$best" ]; then
      best="$bin"
    fi
  done

  if [ -n "$best" ]; then
    echo "$best"
    return 0
  fi
  return 1
}

echo "[1/3] Checking Node.js (>= 22)..."
NODE_BIN="$(find_node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "Error: Node.js not found. Please install Node.js 22+ (https://nodejs.org/)." >&2
  exit 1
fi
NODE_VER="$("$NODE_BIN" -v)"
NODE_MAJOR="$("$NODE_BIN" -p 'Number(process.versions.node.split(".")[0])')"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Warning: Detected Node.js ${NODE_VER} (${NODE_BIN}). Node.js >= 22 is recommended for built-in WebSocket." >&2
else
  echo "  Found Node.js ${NODE_VER}: ${NODE_BIN}"
fi

echo "[2/3] Installing Elemental Picker to ${TARGET_DIR} ..."
mkdir -p "${TARGET_DIR}"
rm -rf "${TARGET_DIR}/assets" "${TARGET_DIR}/sidecars"
cp "${SCRIPT_DIR}/plugin.json" "${TARGET_DIR}/plugin.json"
[ -f "${SCRIPT_DIR}/README.md" ] && cp "${SCRIPT_DIR}/README.md" "${TARGET_DIR}/README.md"
[ -f "${SCRIPT_DIR}/LICENSE" ] && cp "${SCRIPT_DIR}/LICENSE" "${TARGET_DIR}/LICENSE"
cp -R "${SCRIPT_DIR}/assets" "${TARGET_DIR}/assets"
cp -R "${SCRIPT_DIR}/sidecars" "${TARGET_DIR}/sidecars"
rm -f "${TARGET_DIR}/sidecars/periodic_table/status.json"

echo "[3/3] Configuring local Node path in sidecar.json..."
"$NODE_BIN" -e '
const fs = require("node:fs");
const p = process.argv[1];
const nodeBin = process.argv[2];
const cfg = JSON.parse(fs.readFileSync(p, "utf8"));
cfg.command = nodeBin;
fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n", "utf8");
' "${TARGET_DIR}/sidecars/periodic_table/sidecar.json" "${NODE_BIN}"

echo ""
echo "Elemental Picker installed!"
echo "------------------------------------------------------------"
echo "Next steps:"
echo "1. Fully quit Antigravity Desktop (Cmd + Q)"
echo "2. Launch with local loopback debugging enabled:"
echo '   open -a "Antigravity" --args --remote-debugging-port=0 --remote-debugging-address=127.0.0.1'
echo "3. Left-click the model selector to open Elemental Picker."
echo "   Right-click or Shift+Click anytime for the native menu."
echo "------------------------------------------------------------"
