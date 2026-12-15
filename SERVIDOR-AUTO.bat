@echo off
chcp 65001 >nul
title Epic Road - servidor (se actualiza solo desde GitHub)
cd /d "%~dp0server"

if not exist config.json (
  echo.
  echo [ERROR] Falta server\config.json.
  echo Copia config.example.json como config.json y escribe ahi tu usuario
  echo y contraseña de SQL Server.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Instalando dependencias del servidor, solo la primera vez...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install fallo. ¿Esta instalado Node.js? https://nodejs.org
    pause
    exit /b 1
  )
)

cd /d "%~dp0"
node herramientas\servidor-auto.mjs
pause
