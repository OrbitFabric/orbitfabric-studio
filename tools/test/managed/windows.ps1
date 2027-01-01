# Invoke only in a fresh, isolated acceptance process after install.py.
param([Parameter(Mandatory)][string]$Root)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:PATH = "$Root\core\Scripts;" + $env:PATH
$env:ORBITFABRIC_STATE_DIR = "$Root\state"
$env:TEMP = $env:TMP = (New-Item -ItemType Directory "$Root\temp").FullName
$inventory = Get-Content -Raw "$Root\ev\inventory.json" | ConvertFrom-Json
$fp = ($inventory | Where-Object release_version -eq '0.1.3').manifest_path
$c3 = ($inventory | Where-Object release_version -eq '0.2.2')[0].manifest_path
$exe = (Resolve-Path 'src-tauri\target\debug\orbitfabric-studio.exe').Path
python -m pip install websocket-client==1.9.0
python -u "$PSScriptRoot\desktop\managed.py" $exe "$Root\reference" $fp $c3 "$Root\ev\windows"
