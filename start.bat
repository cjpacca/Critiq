@echo off
title Critiq Local Desktop
echo ========================================
echo        Iniciando Critiq...
echo ========================================

:: Verificar Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado.
    echo Por favor instala Node.js v20 o superior desde https://nodejs.org
    pause
    exit /b
)

:: Crear .env inicial si no existe
if not exist ".env" (
    if exist ".env.example" (
        echo [0/3] Creando archivo .env desde .env.example...
        copy ".env.example" ".env" >nul
        echo       (Opcional) Anade tu TMDB_API_KEY en .env para buscar Peliculas y Series.
    )
)

:: Instalar dependencias si faltan
if not exist "node_modules" (
    echo [1/3] Instalando dependencias base (solo la primera vez)...
    call npm install
)

:: Inicializar BD local SQLite si no existe
if not exist "prisma\critiq.db" (
    echo [2/3] Preparando base de datos local SQLite...
    call npx prisma generate
    call npx prisma db push
)

:: Iniciar Electron Desktop App
echo [3/3] Abriendo aplicacion de escritorio...
call npm run desktop
