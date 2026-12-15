@echo off
chcp 65001 >nul
title Cloudflare - tunel del juego (puerto 3000)
rem ---------------------------------------------------------------
rem  Tunel HTTPS GRATIS y SIN LIMITE DE DATOS (Cloudflare Quick Tunnel).
rem  No necesita cuenta. Sustituye a NGROK.bat para las pruebas.
rem  1) Arranca primero BASLAT.bat (el servidor).
rem  2) Despues abre este archivo.
rem  3) Copia la direccion https://xxxx.trycloudflare.com que aparece.
rem  La direccion cambia cada vez que abres este archivo.
rem ---------------------------------------------------------------
set CF=C:\cloudflared\cloudflared.exe

if not exist "%CF%" (
  echo Descargando cloudflared desde GitHub oficial de Cloudflare, unos 60 MB...
  if not exist C:\cloudflared mkdir C:\cloudflared
  curl -L -o "%CF%" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  if not exist "%CF%" (
    echo No se pudo descargar. Revisa tu internet y vuelve a intentarlo.
    pause
    exit /b 1
  )
)

echo.
echo ================================================================
echo  Busca abajo una linea con  https://....trycloudflare.com
echo  Esa es la direccion que escribes en la app SON del celular.
echo  NO cierres esta ventana mientras juegas.
echo ================================================================
echo.
"%CF%" tunnel --no-autoupdate --url http://localhost:3000
pause
