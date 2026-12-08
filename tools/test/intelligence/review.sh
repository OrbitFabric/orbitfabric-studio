#!/usr/bin/env bash
set -euo pipefail
identity=${1:?Supply golden or default}
output=${2:?Supply an evidence directory}
case "$identity" in
  golden) export VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed ;;
  default) unset VITE_STUDIO_VISUAL_IDENTITY ;;
  *) exit 2 ;;
esac
mkdir -p "$output"
node node_modules/vite/bin/vite.js --config tools/test/scenario-browser/vite.config.ts --host 127.0.0.1 --port 1430 --strictPort > "$output/$identity-server.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..100}; do
  if curl -fsS http://127.0.0.1:1430/ -o /dev/null 2>/dev/null; then break; fi
  sleep .1
done
node tools/test/intelligence/walkthrough.cjs http://127.0.0.1:1430 "$identity" "$output"
