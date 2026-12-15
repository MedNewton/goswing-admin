#!/usr/bin/env bash
# Starts the GooSwing site on the VPS: loads ./.env (its values win over the
# shell's), then runs the Next.js server. Used by PM2 or systemd.
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -f .env ]; then
  echo "Missing .env next to server.js (copy env.serveur.exemple)." >&2
  exit 1
fi
set -a
. ./.env
set +a
exec node server.js
