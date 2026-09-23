@echo off
title PENDEKAR Server & Cloudflare Tunnel
cd /d "%~dp0"

echo [1/2] Memulakan Pelayan Web PENDEKAR (Port 80)...
start "PENDEKAR_HTTP" /b python server.py

echo [2/2] Memulakan Cloudflare Tunnel (pendekar.eagame.my)...
start "PENDEKAR_TUNNEL" /b "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel run --token eyJhIjoiNDkwNDE2YzQ4ZTVlMjQ5YzY3MmVmOTdjMzRkNzgzNWUiLCJ0IjoiOGY4ZDRmM2QtYTA0ZS00ZDI1LTljZjctYjY5ZDcxNDQ0ZjlhIiwicyI6Ik1UZzFOR1l5WWpndFkyRTVNUzAwWVRReUxXSmxNV0V0TW1Zell6RTBNamRsWkdOaSJ9

echo.
echo ========================================================
echo PENDEKAR sedang beroperasi di: https://pendekar.eagame.my
echo Tekan pangkah (X) atau jalankan stop_server.bat untuk henti.
echo ========================================================
