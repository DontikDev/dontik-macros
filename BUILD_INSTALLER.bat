@echo off
setlocal
title Dontik Macros - Build Windows Installer
cd /d "%~dp0"
set "LOG=%~dp0build-installer.log"
echo ========================================== 
echo       DONTIK MACROS - AUTO BUILDER
echo ==========================================
echo Log: "%LOG%"
echo.

> "%LOG%" echo Dontik Macros build log
>> "%LOG%" echo Project: %CD%
>> "%LOG%" echo Started: %DATE% %TIME%

where node
if errorlevel 1 goto no_node
where npm
if errorlevel 1 goto no_npm

echo.
echo [1/4] Node.js:
node --version
if errorlevel 1 goto failed
call npm --version
if errorlevel 1 goto failed

echo.
echo [2/4] Installing project dependencies...
call npm install --prefer-online --no-audit --no-fund >> "%LOG%" 2>&1
if errorlevel 1 goto failed
echo Dependencies installed.

echo.
echo [3/4] Preparing application icon...
if not exist "build" mkdir "build"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\make-icon.ps1" >> "%LOG%" 2>&1
if errorlevel 1 goto failed
echo Icon prepared.

echo.
echo [4/4] Building Windows x64 installer (unsigned)...
call npm run build:installer >> "%LOG%" 2>&1
if errorlevel 1 goto failed

echo.
echo [5/5] Installer icon is configured through electron-builder NSIS installerIcon.

echo BUILD COMPLETED. Installer is in the release folder.
if exist "%~dp0release" start "" "%~dp0release"
pause
exit /b 0

:no_node
echo ERROR: Node.js not found. Install Node.js LTS from https://nodejs.org/
goto show_log
:no_npm
echo ERROR: npm not found. Reinstall Node.js with npm enabled.
goto show_log
:failed
echo.
echo BUILD FAILED. Last log lines:
if exist "%LOG%" powershell -NoProfile -Command "Get-Content -LiteralPath '%LOG%' -Tail 35"
:show_log
echo.
echo Log path: "%LOG%"
pause
exit /b 1
