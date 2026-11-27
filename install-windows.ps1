param(
  [switch]$SkipShortcuts
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$pluginName = 'elemental-picker'
$targetDir = Join-Path $env:USERPROFILE ".gemini\config\plugins\$pluginName"

Write-Host "[1/3] Checking Node.js (>= 22) ..." -ForegroundColor Cyan
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "Node.js not found in PATH. Please install Node.js 22+ from https://nodejs.org/"
}
$nodeBin = $nodeCmd.Source
$nodeVer = (& $nodeBin -v).Trim()
$nodeMajor = if ($nodeVer -match '^v?(\d+)') { [int]$Matches[1] } else { 0 }
if ($nodeMajor -lt 22) {
  Write-Warning "Detected Node.js $nodeVer ($nodeBin). Node.js >= 22 is recommended for built-in WebSocket."
} else {
  Write-Host "  Found Node.js $nodeVer ($nodeBin)" -ForegroundColor Green
}

Write-Host "[2/3] Installing Elemental Picker to $targetDir ..." -ForegroundColor Cyan
New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
Remove-Item -Path (Join-Path $targetDir 'assets'), (Join-Path $targetDir 'sidecars') -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item -Path (Join-Path $scriptDir 'plugin.json') -Destination $targetDir -Force
if (Test-Path (Join-Path $scriptDir 'README.md')) {
  Copy-Item -Path (Join-Path $scriptDir 'README.md') -Destination $targetDir -Force
}
if (Test-Path (Join-Path $scriptDir 'LICENSE')) {
  Copy-Item -Path (Join-Path $scriptDir 'LICENSE') -Destination $targetDir -Force
}
Copy-Item -Path (Join-Path $scriptDir 'assets') -Destination $targetDir -Recurse -Force
Copy-Item -Path (Join-Path $scriptDir 'sidecars') -Destination $targetDir -Recurse -Force
Remove-Item -Path (Join-Path $targetDir 'sidecars\periodic_table\status.json') -Force -ErrorAction SilentlyContinue

$sidecarPath = Join-Path $targetDir 'sidecars\periodic_table\sidecar.json'
$cfg = Get-Content -Path $sidecarPath -Raw -Encoding UTF8 | ConvertFrom-Json
$cfg.command = $nodeBin
$sidecarJson = ($cfg | ConvertTo-Json -Depth 10) + "`n"
[System.IO.File]::WriteAllText($sidecarPath, $sidecarJson, (New-Object System.Text.UTF8Encoding($false)))

if (-not $SkipShortcuts) {
  Write-Host "[3/3] Configuring local loopback debug flags on Antigravity shortcuts ..." -ForegroundColor Cyan
  $debugFlags = '--remote-debugging-port=0 --remote-debugging-address=127.0.0.1'
  $shortcuts = @(
    (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Antigravity.lnk'),
    (Join-Path $env:USERPROFILE 'Desktop\Antigravity.lnk'),
    (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Antigravity.lnk')
  ) | Select-Object -Unique
  $shell = New-Object -ComObject WScript.Shell
  foreach ($lnk in $shortcuts) {
    if (Test-Path $lnk) {
      $sc = $shell.CreateShortcut($lnk)
      if ($sc.TargetPath -like '*Antigravity.exe') {
        $existing = ($sc.Arguments | Out-String).Trim()
        if ($existing -notlike '*--remote-debugging-port=*') {
          $sc.Arguments = if ($existing) { "$existing $debugFlags" } else { $debugFlags }
          $sc.Save()
          Write-Host "  Updated shortcut: $lnk" -ForegroundColor Green
        }
      }
    }
  }
}

Write-Host ""
Write-Host "Done! Please fully quit Antigravity Desktop and reopen it from your shortcut." -ForegroundColor Yellow
