@echo off
title Hunter's Ledger - Local MHW: Iceborne Companion
cd /d "%~dp0"

if not exist "server\node_modules" (
  echo Memasang dependensi server...
  call npm --prefix server install
)

rem Paket font Grenze ditambahkan di Fase 5; folder node_modules lama perlu dilengkapi.
if not exist "web\node_modules\@fontsource\grenze" (
  echo Memasang dependensi web...
  call npm --prefix web install
)

if not exist "storage\game.db" (
  echo Database lokal belum ada. Menjalankan ETL...
  call npm run etl
)

if not exist "storage\guides.db" (
  echo guides.db belum ada. Membangun ulang dari data kurasi...
  call npm run etl:guides
)

rem Build ulang setiap start agar perubahan kode terbaru selalu ikut terpakai (sekitar 5 detik).
echo Menyiapkan build terbaru frontend dan server...
call npm run build
if errorlevel 1 (
  echo.
  echo Build gagal. Periksa pesan error di atas, lalu jalankan ulang file ini.
  pause
  exit /b 1
)

echo.
echo Menjalankan Hunter's Ledger di http://localhost:3470
echo Tekan Ctrl+C di jendela ini untuk menghentikan server.
echo.
start "" "http://localhost:3470"
call npm run start
