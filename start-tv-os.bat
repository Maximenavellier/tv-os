@echo off
setlocal
set "ROOT=%~dp0"
set "SERVER_DIR=%ROOT%server"
set "CLIENT_DIR=%ROOT%client"

:: Ajoute les chemins standard Node.js au PATH
set "PATH=%ProgramFiles%\nodejs;%ProgramFiles(x86)%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%APPDATA%\npm;%PATH%"

:: Verifie si Node.js et npm sont disponibles, sinon installation auto via winget
where node >nul 2>&1
if errorlevel 1 goto :install_node
where npm.cmd >nul 2>&1
if errorlevel 1 goto :install_node
goto :bootstrap

:install_node
echo [TV OS] Node.js manquant. Tentative d'installation automatique via winget...
where winget >nul 2>&1
if errorlevel 1 goto :node_missing
winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
set "PATH=%ProgramFiles%\nodejs;%ProgramFiles(x86)%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%APPDATA%\npm;%PATH%"
where node >nul 2>&1
if errorlevel 1 goto :node_missing
where npm.cmd >nul 2>&1
if errorlevel 1 goto :node_missing
goto :bootstrap

:node_missing
echo.
echo [ERREUR] Node.js / npm introuvable sur ce PC.
echo Installe Node.js LTS depuis https://nodejs.org puis relance start-tv-os.bat.
echo.
pause
exit /b 1

:bootstrap
if not exist "%SERVER_DIR%\node_modules" (
  echo [TV OS] Installation des dependances serveur...
  cd /d "%SERVER_DIR%"
  call npm.cmd install
  if errorlevel 1 (
    echo [ERREUR] Echec npm install dans server.
    pause
    exit /b 1
  )
)

set "GIT_REV="
for /f "delims=" %%i in ('git -C "%ROOT%." rev-parse HEAD 2^>nul') do set "GIT_REV=%%i"
set "BUILD_REV="
if exist "%CLIENT_DIR%\dist\.build-rev" set /p BUILD_REV=<"%CLIENT_DIR%\dist\.build-rev"

set "NEED_BUILD=0"
if not exist "%CLIENT_DIR%\dist\index.html" set "NEED_BUILD=1"
if defined GIT_REV if /i not "%GIT_REV%"=="%BUILD_REV%" set "NEED_BUILD=1"

if "%NEED_BUILD%"=="1" (
  echo [TV OS] Compilation du client TV OS...
  cd /d "%CLIENT_DIR%"
  if not exist "%CLIENT_DIR%\node_modules" (
    call npm.cmd install
    if errorlevel 1 (
      echo [ERREUR] Echec npm install dans client.
      pause
      exit /b 1
    )
  )
  call npm.cmd run build
  if errorlevel 1 (
    echo [ERREUR] Echec npm run build dans client.
    pause
    exit /b 1
  )
  if defined GIT_REV >"%CLIENT_DIR%\dist\.build-rev" echo %GIT_REV%
)

cd /d "%ROOT%"

:: 1. Demarre le serveur TV OS Node si le port 4321 ne repond pas encore
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4321/api/health -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "TV OS Server" /min cmd /c "cd /d "%SERVER_DIR%" && node index.mjs"
)

:: 2. Attend que le serveur soit pret (max 15s)
powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4321/api/health -TimeoutSec 1 | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"
if errorlevel 1 (
  echo [ERREUR] Le serveur TV OS n'a pas repondu sur le port 4321.
  pause
  exit /b 1
)

:: 3. Ouvre TV OS sur l'ecran cible sans barre Windows ni onglets
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%launch-tv-os.ps1" -ServerDir "%SERVER_DIR%"
