param([Parameter(Mandatory)][string]$Root)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:PATH = "$Root\core\Scripts;" + $env:PATH
$env:ORBITFABRIC_STATE_DIR = "$Root\state"
$env:R2_BENCH = $Root
Copy-Item -Recurse tests/fixtures/sp3-r1/cosmos "$Root\relocated"
cargo test --locked --manifest-path src-tauri/Cargo.toml native_installed_observations -- --ignored --nocapture
node node_modules/typescript/bin/tsc -p tsconfig.logic-tests.json
'{"type":"commonjs"}' | Set-Content .test-dist/package.json
node tools/test/managed/compare.mjs
