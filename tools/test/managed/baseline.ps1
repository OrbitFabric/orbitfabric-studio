$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$ev = "$env:D\ev"
@'
fn main() {
    let path = std::env::args_os().nth(1).unwrap();
    let canonical = std::fs::canonicalize(path).unwrap();
    println!("{}", canonical.to_str().unwrap());
}
'@ | Set-Content "$env:D\probe.rs"
rustc "$env:D\probe.rs" -o "$env:D\probe.exe"
$rows = foreach ($instance in (Get-Content -Raw "$ev\inventory.json" | ConvertFrom-Json)) {
    $locator = $instance.manifest_path
    $resolved = & "$env:D\probe.exe" $locator
    $digest = (Get-FileHash -LiteralPath $resolved).Hash
    if ($digest -ne $instance.manifest_sha256 -or $resolved -cne "\\?\$locator") { throw 'Unexpected R1 observation' }
    [PSCustomObject]@{ instance=$instance.instance_id; raw=$locator; resolved=$resolved; sha256=$digest; r1LiteralMatch=($locator -ceq $resolved) }
}
$rows | ConvertTo-Json | Tee-Object "$ev\probe.json"
