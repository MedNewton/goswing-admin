#!/usr/bin/env bash
# Builds the site for the OVH VPS and packs it into one zip.
#
#   bash scripts/build-ovh.sh
#
# Needs Node 20+ and, in .env.local (or .env.production / the shell), the
# public values that are baked into the build:
#   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY   (required)
#   NEXT_PUBLIC_GOOGLE_PLACES_API_KEY   (maps and address search)
# Secret keys are NOT needed here: they go in the .env file on the server.
#
# Output: goswing-site-ovh-<commit>.zip at the repo root, containing
#   server.js, .next/, node_modules/, public/  (the standalone server)
#   start.sh                                   (loads .env, starts the server)
#   DEPLOIEMENT-OVH.md, env.serveur.exemple    (guide and settings template)
set -euo pipefail
cd "$(dirname "$0")/.."

value_of() {
  local name="$1"
  if [ -n "${!name:-}" ]; then printf '%s' "${!name}"; return; fi
  for f in .env.production.local .env.local .env.production .env; do
    if [ -f "$f" ]; then
      local line
      line=$(grep -E "^${name}=" "$f" | tail -1 || true)
      if [ -n "$line" ]; then printf '%s' "${line#*=}" | tr -d '"'"'"; return; fi
    fi
  done
}

missing=0
for name in NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY NEXT_PUBLIC_GOOGLE_PLACES_API_KEY; do
  if [ -z "$(value_of "$name")" ]; then
    echo "Missing $name (add it to .env.local, from Vercel > Settings > Environment Variables)." >&2
    missing=1
  fi
done
[ "$missing" = 0 ] || exit 1

echo "1/3 Installing dependencies…"
npm ci --no-audit --no-fund

echo "2/3 Building…"
rm -rf .next
NODE_ENV=production SKIP_ENV_VALIDATION=1 npx next build

echo "3/3 Packing…"
sha=$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M)
out="ovh-build"
rm -rf "$out"
mkdir -p "$out"
cp -R .next/standalone/. "$out/"
mkdir -p "$out/.next"
cp -R .next/static "$out/.next/static"
cp -R public "$out/public"
# The server reads its settings from the .env on the VPS, never from the build.
rm -f "$out"/.env "$out"/.env.*
cp scripts/ovh-start.sh "$out/start.sh"
chmod +x "$out/start.sh"
cp docs/DEPLOIEMENT-OVH.md "$out/DEPLOIEMENT-OVH.md"
cp docs/env.serveur.exemple "$out/env.serveur.exemple"
zip_name="goswing-site-ovh-${sha}.zip"
rm -f "$zip_name"
(cd "$out" && zip -qr "../$zip_name" .)
rm -rf "$out"
echo "Done: $zip_name"
