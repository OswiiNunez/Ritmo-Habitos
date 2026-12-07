@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22.12 o posterior y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  call npm.cmd ci
  if errorlevel 1 goto error
)
call npm.cmd run build
if errorlevel 1 goto error
echo.
echo Abre http://localhost:4173 en Chrome o Edge.
echo Para detener el servidor, pulsa Ctrl+C.
call npm.cmd run preview -- --port 4173 --strictPort
exit /b
:error
echo No se pudo iniciar. Revisa el mensaje anterior y el README.
pause
exit /b 1
