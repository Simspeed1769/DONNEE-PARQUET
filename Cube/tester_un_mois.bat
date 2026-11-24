@echo off
title Test DAMIR sur un mois - Forsides
cd /d "%~dp0"
python -m pip install --user -q --upgrade duckdb
python construire_cube.py --test
pause
