@echo off
REM ============================================================
REM  EPM Copilot - Vendas Dia Dashboard
REM  Windows startup script
REM  Usage: start.bat [--mcp]
REM         --mcp  also starts the MCP server (requires EPBCS access)
REM ============================================================

setlocal

SET ROOT=%~dp0
SET DASHBOARD=%ROOT%dashboard-react

echo.
echo  EPM Copilot - Vendas Dia
echo  ========================

REM ── Check Python ─────────────────────────────────────────────
python --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Python not found. Install from https://python.org
    pause & exit /b 1
)

REM ── Check Node ───────────────────────────────────────────────
node --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js not found. Install from https://nodejs.org
    pause & exit /b 1
)

REM ── Install Python dependencies ──────────────────────────────
echo  [1/4] Installing Python dependencies...
pip install -r "%ROOT%requirements.txt" -q

REM ── Install Node dependencies ────────────────────────────────
echo  [2/4] Installing Node dependencies...
cd /d "%DASHBOARD%"
call npm install --silent

REM ── Start FastAPI in a new window ────────────────────────────
echo  [3/4] Starting FastAPI server on http://127.0.0.1:8000 ...
start "EPM FastAPI :8000" cmd /k "cd /d "%ROOT%" && python scripts/api_server.py"

REM ── Optionally start MCP server ──────────────────────────────
if "%1"=="--mcp" (
    echo  [3b]  Starting MCP server on http://127.0.0.1:3001 ...
    start "EPM MCP :3001" cmd /k "cd /d "%ROOT%" && python epbcs_vendas_mcp_http.py"
    timeout /t 3 /nobreak >nul
)

REM ── Start Vite ───────────────────────────────────────────────
echo  [4/4] Starting dashboard on http://localhost:5173 ...
timeout /t 2 /nobreak >nul
start "EPM Dashboard :5173" cmd /k "cd /d "%DASHBOARD%" && npm run dev"

echo.
echo  All services started.
echo    Dashboard : http://localhost:5173
echo    API       : http://127.0.0.1:8000
echo    API docs  : http://127.0.0.1:8000/docs
if "%1"=="--mcp" echo    MCP       : http://127.0.0.1:3001
echo.
pause
