$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sourcePath = Join-Path $root 'public/dontik-dm.png'
$iconPath = Join-Path $root 'build/dontik-dm.ico'
$sidebarPath = Join-Path $root 'build/installer-sidebar.bmp'

if (!(Test-Path $sourcePath)) { throw "Green app icon source not found: $sourcePath" }
if (!(Test-Path $iconPath)) { throw "Multi-resolution Windows ICO not found: $iconPath" }
if (!(Test-Path $sidebarPath)) { throw "Installer sidebar image not found: $sidebarPath" }

Write-Host "Using bundled green Dontik Macros icon:"
Write-Host "  $sourcePath"
Write-Host "  $iconPath"
Write-Host "  $sidebarPath"
# Do not recreate the ICO here: the bundled ICO already contains all Windows sizes.
