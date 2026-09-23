@echo off
title Hentikan PENDEKAR
echo Menghentikan proses server dan cloudflared...
taskkill /F /FI "WINDOWTITLE eq PENDEKAR*" /T 2>nul
taskkill /F /IM cloudflared.exe 2>nul
echo Servis PENDEKAR telah dihentikan.
pause
