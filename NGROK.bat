@echo off
chcp 65001 >nul
title ngrok - tunel del juego (puerto 3000)
rem ---------------------------------------------------------------
rem  Abre el tunel HTTPS de ngrok hacia el servidor del juego.
rem  Arranca primero BASLAT.bat (el servidor) y despues este archivo.
rem
rem  DOMINIO FIJO (recomendado): entra en https://dashboard.ngrok.com
rem  -> Domains, reclama tu dominio gratis y escribelo abajo, por ejemplo:
rem      set DOMINIO=algo-bonito.ngrok-free.app
rem  Asi la direccion no cambia y en el celular solo se escribe una vez.
rem ---------------------------------------------------------------
set DOMINIO=

if "%DOMINIO%"=="" (
  echo Sin dominio fijo: la direccion cambiara cada vez que abras este archivo.
  echo Copia la linea "Forwarding https://..." y pasala a tu amigo.
  echo.
  C:\ngrok\ngrok.exe http 3000
) else (
  echo Direccion para el celular: https://%DOMINIO%
  echo.
  C:\ngrok\ngrok.exe http --url=%DOMINIO% 3000
)
pause
