param(
  [string]$ServerDir = (Join-Path $PSScriptRoot 'server')
)

$ErrorActionPreference = 'Stop'

try {
  $d = Invoke-RestMethod 'http://127.0.0.1:4321/api/displays' -TimeoutSec 5
  $tv = $d.screens | Where-Object { $_.index -eq $d.selectedIndex } | Select-Object -First 1
  if (-not $tv) { $tv = $d.screens[0] }
} catch {
  $tv = $null
}

$candidates = @(
  'C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe',
  'C:\Program Files (x86)\BraveSoftware\Brave-Browser\Application\brave.exe',
  (Join-Path $env:LOCALAPPDATA 'BraveSoftware\Brave-Browser\Application\brave.exe'),
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Google\Chrome\Application\chrome.exe'
)

$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($browser -and $tv) {
  $profileDir = Join-Path $ServerDir 'data\tv-browser-profile'
  Start-Process -FilePath $browser -ArgumentList @(
    '--app=http://localhost:4321',
    "--user-data-dir=$profileDir",
    "--window-position=$($tv.x),$($tv.y)",
    "--window-size=$($tv.w),$($tv.h)",
    '--start-fullscreen'
  )
} elseif ($browser) {
  Start-Process -FilePath $browser -ArgumentList @('--app=http://localhost:4321', '--start-fullscreen')
} else {
  Start-Process 'http://localhost:4321'
}
