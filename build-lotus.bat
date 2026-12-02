@echo off
setlocal enabledelayedexpansion
chcp 65001 > nul
cd /d "%~dp0"
title Lotus - Build Rapida

set "ARG=%~1"
set "NO_PAUSE=0"

if not "%ARG%"=="" (
    set "NO_PAUSE=1"
    if /i "%ARG%"=="web" goto opt_web
    if /i "%ARG%"=="test" goto opt_web
    if /i "%ARG%"=="portable" goto opt_portable
    if /i "%ARG%"=="exe" goto opt_exe
    if /i "%ARG%"=="apk" goto opt_apk
    if /i "%ARG%"=="all" goto opt_all
    if /i "%ARG%"=="run" goto opt_run
    echo [ERRO] Argumento desconhecido: "%ARG%"
    echo Uso rapido: build-lotus.bat [web ^| portable ^| exe ^| apk ^| all ^| run]
    exit /b 1
)

:menu
cls
echo ================================================================
echo   SISTEMA LOTUS - BUILD RAPIDA (WINDOWS / ANDROID / WEB)
echo ================================================================
echo.
echo   [1] Build Web + Auditoria Modular + Testes (mais rapido)
echo   [2] Windows Portatil (.exe unico em dist\Lotus_Portable.exe)
echo   [3] Windows Completo (Setup + Portatil em dist\)
echo   [4] Android APK (dist\Lotus.apk)
echo   [5] Build Tudo (Testes + Web + Windows + Android)
echo   [6] Abrir Lotus Desktop em Modo Dev (npm start)
echo   [0] Sair
echo.
set /p "OPT=Escolha uma opcao: "

if "%OPT%"=="1" goto opt_web
if "%OPT%"=="2" goto opt_portable
if "%OPT%"=="3" goto opt_exe
if "%OPT%"=="4" goto opt_apk
if "%OPT%"=="5" goto opt_all
if "%OPT%"=="6" goto opt_run
if "%OPT%"=="0" exit /b 0
echo Opcao invalida.
timeout /t 2 > nul
goto menu

:opt_web
echo.
echo [1/2] Executando auditoria modular e empacotamento Web...
call node build.js
if errorlevel 1 goto fail
echo.
echo [2/2] Executando suite automatizada de testes...
call node scratch\test-suite.js
if errorlevel 1 goto fail
goto success

:opt_portable
echo.
echo [1/2] Executando auditoria modular e testes...
call node build.js
if errorlevel 1 goto fail
call node scratch\test-suite.js
if errorlevel 1 goto fail
echo.
echo [2/2] Compilando Windows Portatil (dist\Lotus_Portable.exe)...
call npm run build:exe:portable
if errorlevel 1 goto fail
goto success

:opt_exe
echo.
echo [1/2] Executando auditoria modular e testes...
call node build.js
if errorlevel 1 goto fail
call node scratch\test-suite.js
if errorlevel 1 goto fail
echo.
echo [2/2] Compilando Windows Setup + Portatil...
call npm run build:exe
if errorlevel 1 goto fail
goto success

:opt_apk
echo.
echo [1/2] Executando testes antes do APK...
call node scratch\test-suite.js
if errorlevel 1 goto fail
echo.
echo [2/2] Compilando Android APK (dist\Lotus.apk)...
call npm run build:apk
if errorlevel 1 goto fail
goto success

:opt_all
echo.
echo [1/2] Executando suite automatizada de testes...
call node scratch\test-suite.js
if errorlevel 1 goto fail
echo.
echo [2/2] Gerando Web, Android APK e Windows Setup/Portatil...
call npm run build:all
if errorlevel 1 goto fail
goto success

:opt_run
echo.
echo Abrindo Lotus Desktop (Electron)...
call npm start
if errorlevel 1 goto fail
goto end_ok

:success
echo.
echo ================================================================
echo   BUILD CONCLUIDA COM SUCESSO! Arquivos em dist\:
echo ================================================================
if exist dist (
    dir /b dist\*.exe dist\*.apk dist\*.html 2>nul
)
echo.
if "%NO_PAUSE%"=="1" exit /b 0
pause
goto menu

:fail
echo.
echo ================================================================
echo   [FALHA] O processo foi interrompido com erro.
echo ================================================================
if "%NO_PAUSE%"=="1" exit /b 1
pause
goto menu

:end_ok
if "%NO_PAUSE%"=="1" exit /b 0
goto menu
