@echo off
title Tuts
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js tidak dijumpai. Pasang dari https://nodejs.org & pause & exit /b 1)
node server.js
if errorlevel 1 pause
