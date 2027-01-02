#!/usr/bin/env bash
# Run under Xvfb on a disposable account, after install.py.
set -euo pipefail
export D="${1:?qualification root}"
export PATH="$D/core/bin:$PATH" ORBITFABRIC_STATE_DIR="$D/state"
export TAURI_WEBVIEW_AUTOMATION=true WEBKIT_DISABLE_DMABUF_RENDERER=1 LIBGL_ALWAYS_SOFTWARE=1 GSETTINGS_BACKEND=memory
export NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1
scripts="$PWD/tools/test/managed/desktop"
binary="$PWD/src-tauri/target/debug/orbitfabric-studio"
fp=$(jq -er '.[]|select(.release_version=="0.1.4")|.manifest_path' "$D/ev/inventory.json")
c3=$(jq -er '[.[]|select(.release_version=="0.2.2")][0].manifest_path' "$D/ev/inventory.json")
drive() (
  export XDG_RUNTIME_DIR="$D/runtime-$2-$3" XDG_DATA_HOME="$D/data-$2-$3" XDG_CONFIG_HOME="$D/config-$2-$3" XDG_CACHE_HOME="$D/cache-$2-$3"
  mkdir -m700 "$XDG_RUNTIME_DIR"
  WebKitWebDriver --host=127.0.0.1 --port="$1" &
  pid=$!
  trap 'kill "$pid" || true' EXIT
  sleep 1
  python -u "$scripts/$2.py" "$binary" "${RF_DISPOSABLE_REFERENCE:-$D/reference}" "$fp" "$c3" "$D/ev/$3"
)
if [[ ${2:-} == ordinary ]]; then
  drive 4461 managed ordinary-managed
  drive 4464 replay ordinary-replay
  exit
fi
cp -R "$D/reference" "$D/disposable"
RF_DISPOSABLE_REFERENCE="$D/disposable" drive 4461 managed managed
node node_modules/typescript/bin/tsc -p tsconfig.logic-tests.json
echo '{"type":"commonjs"}' > .test-dist/package.json
node tools/test/managed/mutations.mjs "$D/ev/managed"
drive 4464 replay replay
drive 4459 profiles rf03a
drive 4460 stale rf03a
python "$scripts/verify.py" "$D/ev/rf03a"
mkdir "$D/drift-simulation" "$D/launcher-simulation" "$D/missing-simulation"
cp "$D/state/inventory.json" "$D/drift-simulation/"
cp "$D/state/inventory.json" "$D/missing-simulation/"
cp "$D/core/bin/orbitfabric" "$D/launcher-simulation/"
ORBITFABRIC_STATE_DIR="$D/missing-simulation" drive 4462 negative negative
PATH="$D/launcher-simulation:$PATH" ORBITFABRIC_STATE_DIR="$D/drift-simulation" drive 4463 preflight preflight
git -C "$D/reference" diff --exit-code
git diff --exit-code
