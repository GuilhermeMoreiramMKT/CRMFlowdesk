@echo off
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File scripts\publish-cloudflare.ps1
pause
