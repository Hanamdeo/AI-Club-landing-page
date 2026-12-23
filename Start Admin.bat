i@echo off
cd /d "%~dp0"
echo Starting the private AI Club admin page...
echo Keep this window open while you use the admin page.
echo.
pnpm admin
echo.
echo The admin server has stopped.
pause

so