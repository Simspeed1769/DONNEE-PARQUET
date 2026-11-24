@echo off
title Cube DAMIR - Forsides
cd /d "%~dp0"
python -m pip install --user -q --upgrade duckdb
python construire_cube.py
pause
