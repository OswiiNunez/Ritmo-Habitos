@echo off
setlocal
cd /d "%~dp0mobile-expo"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js LTS y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  call npm.cmd ci
  if errorlevel 1 goto error
)
echo.
echo Abre Expo Go SDK 58 en tu telefono y escanea el QR.
echo Conecta el telefono y la computadora a la misma red Wi-Fi.
echo Deja esta ventana abierta. Para detener, pulsa Ctrl+C.
call npm.cmd start
exit /b
:error
echo No se pudo iniciar Expo. Consulta mobile-expo\README.md.
pause
exit /b 1
