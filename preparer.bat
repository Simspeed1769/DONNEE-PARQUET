@echo off
setlocal
title OUTILS CACA PROUT - Preparation
cd /d "%~dp0"

echo [1/5] Preparation de l'environnement Python...
if not exist "app\backend\.venv\Scripts\python.exe" (
    python -m venv "app\backend\.venv"
)
"app\backend\.venv\Scripts\python.exe" -m pip install -r "app\backend\requirements.txt"
if errorlevel 1 goto :error

echo [2/5] Installation de l'interface...
call npm install --prefix "app\frontend"
if errorlevel 1 goto :error

echo [3/5] Construction de l'interface...
call npm run build --prefix "app\frontend"
if errorlevel 1 goto :error

echo [4/5] Construction du cube compact (quelques minutes)...
if exist "data\cube_arrets.parquet" (
    echo   Cubes du 25/11/2026 en place : rien a reconstruire.
) else if exist "data\cube_damir.parquet" (
    "app\backend\.venv\Scripts\python.exe" "tools\build_cube_compact.py"
    if errorlevel 1 goto :error
) else (
    echo   Cube source absent : etape ignoree.
)

echo [5/5] Construction du cube des reglements...
if exist "data\cube_arrets.parquet" (
    echo   Cubes du 25/11/2026 en place : rien a reconstruire.
) else if exist "data\cube_parts3\main_2025.parquet" (
    "app\backend\.venv\Scripts\python.exe" "tools\build_cube_reglement.py"
    if errorlevel 1 goto :error
) else (
    echo   Tranches de flux absentes : etape ignoree, lecture en annee de reglement limitee au remboursement.
)

echo.
echo OUTILS CACA PROUT est pret. Lancez maintenant DAMIR.bat.
pause
exit /b 0

:error
echo.
echo La preparation a echoue. Verifiez Python, Node.js et votre connexion.
pause
exit /b 1
