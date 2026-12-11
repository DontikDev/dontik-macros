$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = Split-Path -Parent $PSScriptRoot
$vendor = Join-Path $root "vendor"
$vcRedist = Join-Path $vendor "vc_redist.x64.exe"

New-Item -ItemType Directory -Force -Path $vendor | Out-Null

if (-not (Test-Path $vcRedist)) {
    Write-Host "[DOWNLOAD] Microsoft Visual C++ x64 runtime..."
    Invoke-WebRequest -UseBasicParsing `
        -Uri "https://aka.ms/vs/17/release/vc_redist.x64.exe" `
        -OutFile $vcRedist
}
if ((Get-Item $vcRedist).Length -lt 1000000) {
    throw "Downloaded VC++ redistributable looks incomplete: $vcRedist"
}

Write-Host "[OK] Visual C++ runtime is ready."
