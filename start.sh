#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0] < 22 ? 1 : 0)'; then
  echo 'Install Node.js 22 or newer from https://nodejs.org/ and run this script again.' >&2
  exit 1
fi

export DOWNLOAD_ROOT="${DOWNLOAD_ROOT:-$PWD/downloads}"
mkdir -p -- "$DOWNLOAD_ROOT"
if [[ -z "${QB_PASSWORD:-}" ]]; then
  read -rs -p 'qBittorrent Web UI password: ' QB_PASSWORD
  printf '\n'
  export QB_PASSWORD
fi
exec node server.mjs
