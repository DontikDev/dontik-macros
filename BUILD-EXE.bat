@echo off
setlocal EnableExtensions
title Dontik Macros - Offline EXE Builder
cd /d "%~dp0"

echo =========================================
echo       DONTIK MACROS BUILD
echo =========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or is not in PATH.
    echo Install Node.js 20 LTS or newer, then reopen this window.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm was not found. Reinstall Node.js with npm included.
    pause
    exit /b 1
)

node -v
call npm -v

echo.
echo [1/5] Preparing Visual C++ runtime...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\prepare-runtime.ps1"
if errorlevel 1 goto failed
if not exist "vendor\vc_redist.x64.exe" (
    echo [ERROR] Visual C++ redistributable is missing after preparation.
    goto failed
)

echo.
echo [2/5] Installing project dependencies...
call npm install
if errorlevel 1 goto failed

echo.
echo [2a/5] Approving and running required Electron/esbuild setup scripts...
call npm install-scripts approve electron esbuild
if errorlevel 1 goto failed
call npm rebuild electron esbuild
if errorlevel 1 goto failed

echo.
echo [3/5] Compiling Electron and web application...
call npm run build:electron
if errorlevel 1 goto failed
call npm run build:web
if errorlevel 1 goto failed

echo.
echo [4/5] Creating Windows installer...
call npx electron-builder --win nsis --x64
if errorlevel 1 goto failed

echo.
if not exist "release\DontikMacros.exe" (
    echo [ERROR] Build finished but release\DontikMacros.exe was not found.
    goto failed
)

echo [5/5] Verifying output...
echo.
echo BUILD SUCCESS!
echo Installer: "%~dp0release\DontikMacros.exe"
pause
exit /b 0

:failed
echo.
echo BUILD FAILED. Copy the complete error output and send it for diagnosis.
pause
exit /b 1
