@echo off
setlocal
set "ROOT=%~dp0"
set "SERVER_DIR=%ROOT%server"
set "CLIENT_DIR=%ROOT%client"

:: 0. Auto-bootstrap si le projet vient d'etre clone via Git sur un nouveau PC
if not exist "%SERVER_DIR%\node_modules" (
  echo [TV OS] Installation des dependances serveur...
  cd /d "%SERVER_DIR%"
  call npm install
)
if not exist "%CLIENT_DIR%\dist\index.html" (
  echo [TV OS] Compilation du client TV OS...
  cd /d "%CLIENT_DIR%"
  if not exist "%CLIENT_DIR%\node_modules" call npm install
  call npm run build
)

:: 1. Demarre le serveur TV OS Node si le port 4321 ne repond pas encore
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://localhost:4321/api/health -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "TV OS Server" /min cmd /c "cd /d "%SERVER_DIR%" && node index.mjs"
)

:: 2. Attend que le serveur soit pret (max 15s)
powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { Invoke-WebRequest -UseBasicParsing http://localhost:4321/api/health -TimeoutSec 1 | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"

:: 3. Recupere la position exacte de l'ecran TV cible et ouvre Brave/Edge en plein ecran dedie sans barre Windows ni onglets
powershell -NoProfile -Command "
$d = Invoke-RestMethod http://localhost:4321/api/displays
$tv = $d.screens | Where-Object { $_.index -eq $d.selectedIndex } | Select-Object -First 1
if (-not $tv) { $tv = $d.screens[0] }
$candidates = @(
  'C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe',
  'C:\Program Files (x86)\BraveSoftware\Brave-Browser\Application\brave.exe',
  \"$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe\",
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Google\Chrome\Application\chrome.exe'
)
$browser = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($browser) {
  $profileDir = Join-Path '%SERVER_DIR%' 'data\tv-browser-profile'
  Start-Process -FilePath $browser -ArgumentList @(
    '--app=http://localhost:4321',
    \"--user-data-dir=$profileDir\",
    \"--window-position=$($tv.x),$($tv.y)\",
    \"--window-size=$($tv.w),$($tv.h)\",
    '--start-fullscreen'
  )
} else {
  Start-Process 'http://localhost:4321'
}
"
