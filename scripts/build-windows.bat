@echo off
setlocal
cd /d "%~dp0.."
call "%~dp0..\BUILD-EXE.bat"
exit /b %errorlevel%
