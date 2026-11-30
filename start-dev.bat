@echo off
echo.
echo  ========================================
echo   LekhaVaani ^| Starting Development Mode
echo  ========================================
echo.

REM Start backend server in a new window
echo [1/2] Starting backend server on http://localhost:5000...
start "LekhaVaani Server" cmd /k "cd /d %~dp0server && node index.js"

REM Wait 2 seconds
timeout /t 2 /nobreak >nul

REM Start frontend in a new window
echo [2/2] Starting React frontend on http://localhost:3000...
start "LekhaVaani Client" cmd /k "cd /d %~dp0client && npm start"

echo.
echo  Both windows are starting. Open http://localhost:3000 in your browser.
echo  Press any key to exit this launcher...
pause >nul
