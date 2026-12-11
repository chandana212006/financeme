@echo off
rem Starts financeme locally on SQLite. Double-click this file, then keep the window open.
setlocal
cd /d "%~dp0"

rem Find php.exe: PATH first, then the winget install location.
set "PHP="
for /f "delims=" %%P in ('where php 2^>nul') do if not defined PHP set "PHP=%%P"
if not defined PHP for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\PHP.PHP.*") do if exist "%%D\php.exe" set "PHP=%%D\php.exe"
if not defined PHP (
  echo PHP was not found. Install it with:  winget install PHP.PHP.8.3
  pause
  exit /b 1
)
for %%F in ("%PHP%") do set "PHPDIR=%%~dpF"

set "FM_DB_DRIVER=sqlite"
set "PORT=8000"

echo financeme is running at http://127.0.0.1:%PORT%
echo Close this window or press Ctrl+C to stop it.
echo.
start "" "http://127.0.0.1:%PORT%"
"%PHP%" -n -d extension_dir="%PHPDIR%ext" -d extension=pdo_sqlite -d extension=pdo_mysql -d extension=mbstring -d extension=fileinfo -d extension=openssl -d display_errors=Off -d log_errors=On -d upload_max_filesize=4M -S 127.0.0.1:%PORT% router.php
pause
