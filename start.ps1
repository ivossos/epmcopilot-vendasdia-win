# ============================================================
#  EPM Copilot - Vendas Dia Dashboard
#  PowerShell startup script
#  Usage: .\start.ps1 [-Mcp]
#         -Mcp  also starts the MCP server (requires EPBCS access)
# ============================================================
param(
    [switch]$Mcp
)

$Root      = $PSScriptRoot
$Dashboard = Join-Path $Root "dashboard-react"

Write-Host ""
Write-Host " EPM Copilot - Vendas Dia" -ForegroundColor Cyan
Write-Host " ========================" -ForegroundColor Cyan

# ── Check Python ─────────────────────────────────────────────
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host " [ERROR] Python not found. Install from https://python.org" -ForegroundColor Red
    exit 1
}

# ── Check Node ───────────────────────────────────────────────
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host " [ERROR] Node.js not found. Install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# ── Install Python dependencies ──────────────────────────────
Write-Host " [1/4] Installing Python dependencies..." -ForegroundColor Yellow
pip install -r "$Root\requirements.txt" -q

# ── Install Node dependencies ────────────────────────────────
Write-Host " [2/4] Installing Node dependencies..." -ForegroundColor Yellow
Set-Location $Dashboard
npm install --silent

# ── Start FastAPI ─────────────────────────────────────────────
Write-Host " [3/4] Starting FastAPI on http://127.0.0.1:8000 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root'; python scripts/api_server.py" -WindowStyle Normal

# ── Optionally start MCP server ──────────────────────────────
if ($Mcp) {
    Write-Host " [3b]  Starting MCP server on http://127.0.0.1:3001 ..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root'; python epbcs_vendas_mcp_http.py" -WindowStyle Normal
    Start-Sleep 3
}

# ── Start Vite ───────────────────────────────────────────────
Write-Host " [4/4] Starting dashboard on http://localhost:5173 ..." -ForegroundColor Yellow
Start-Sleep 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Dashboard'; npm run dev" -WindowStyle Normal

Write-Host ""
Write-Host " All services started." -ForegroundColor Green
Write-Host "   Dashboard : http://localhost:5173"
Write-Host "   API       : http://127.0.0.1:8000"
Write-Host "   API docs  : http://127.0.0.1:8000/docs"
if ($Mcp) { Write-Host "   MCP       : http://127.0.0.1:3001" }
Write-Host ""
