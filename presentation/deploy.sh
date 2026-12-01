#!/usr/bin/env bash
# Build the deck and publish it to https://mountain-year.vercel.app
#   ./presentation/deploy.sh          build + deploy once
#   ./presentation/deploy.sh --watch  rebuild + redeploy whenever src/ or build_deck.py changes
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"

ship() {
  "$ROOT/.venv/bin/python" "$HERE/build_deck.py" | tail -1
  (cd "$HERE" && npx --yes vercel@latest deploy --prod --yes >/dev/null 2>&1) \
    && echo "deployed: https://mountain-year.vercel.app  ($(date +%H:%M:%S))" \
    || echo "deploy failed; run 'npx vercel deploy --prod' in presentation/ to see why"
}

stamp() { find "$HERE/src" "$HERE/build_deck.py" -type f -printf '%T@\n' | sort | tail -1; }

ship
if [[ "${1:-}" == "--watch" ]]; then
  last="$(stamp)"
  echo "watching presentation/src for changes (Ctrl-C to stop)"
  while sleep 3; do
    now="$(stamp)"
    if [[ "$now" != "$last" ]]; then last="$now"; ship; fi
  done
fi
