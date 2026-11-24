@echo off
title Convertisseur Open DAMIR - Forsides
echo ============================================================
echo   CONVERTISSEUR OPEN DAMIR  csv.gz  vers  parquet
echo ============================================================
echo   Verification du composant (rapide si deja installe)...
cd /d "%~dp0"
python -m pip install --user -q --upgrade duckdb
echo.
python convertir_damir.py
echo.
echo ============================================================
echo Si une erreur s'est affichee ci-dessus, faites une capture.
pause
