# Invoke only in a fresh, isolated acceptance process after install.py.
param([Parameter(Mandatory)][string]$Root)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:PATH = "$Root\core\Scripts;" + $env:PATH
$env:ORBITFABRIC_STATE_DIR = "$Root\state"
$inventory = Get-Content -Raw "$Root\ev\inventory.json" | ConvertFrom-Json
$fp = ($inventory | Where-Object release_version -eq '0.1.4').manifest_path
$c3 = ($inventory | Where-Object release_version -eq '0.2.2')[0].manifest_path
$exe = (Resolve-Path 'src-tauri\target\debug\orbitfabric-studio.exe').Path
python -m pip install websocket-client==1.9.0 pywin32==311
Copy-Item -Recurse "$Root\reference" "$Root\disposable"
$env:RF_DISPOSABLE_REFERENCE = "$Root\disposable"
python -u "$PSScriptRoot\desktop\managed.py" $exe "$Root\disposable" $fp $c3 "$Root\ev\windows"
node node_modules/typescript/bin/tsc -p tsconfig.logic-tests.json
'{"type":"commonjs"}' | Set-Content .test-dist/package.json
node tools/test/managed/mutations.mjs "$Root\ev\windows"
python -u "$PSScriptRoot\desktop\replay.py" $exe "$Root\reference" $fp $c3 "$Root\ev\replay"
