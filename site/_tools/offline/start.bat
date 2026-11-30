@echo off
rem Serves this folder on this computer only, and opens the game.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
