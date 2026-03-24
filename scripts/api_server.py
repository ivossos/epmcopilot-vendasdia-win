import sqlite3
import subprocess
import sys
import os
from typing import Dict, List, Any, Optional
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pathlib import Path
import json

app = FastAPI(title="Vendas API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH  = Path(__file__).resolve().parent.parent / "data" / "vendas_data.db"
ROOT     = Path(__file__).resolve().parent.parent
CFG_FILE = ROOT / "config" / "assumptions.json"


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.executescript("""
        CREATE TABLE IF NOT EXISTS fact_vendas (
            scenario  TEXT,
            year      TEXT,
            month     TEXT,
            filial    TEXT,
            categoria TEXT,
            account   TEXT,
            value     REAL
        );
        CREATE INDEX IF NOT EXISTS idx_vendas_sym    ON fact_vendas(scenario, year, month);
        CREATE INDEX IF NOT EXISTS idx_vendas_filial ON fact_vendas(filial);

        CREATE TABLE IF NOT EXISTS dashboard_blobs (
            dashboard_name TEXT,
            year           TEXT,
            month          TEXT,
            data_json      TEXT,
            PRIMARY KEY (dashboard_name, year, month)
        );
    """)
    conn.commit()
    conn.close()


init_db()


# ── /api/current_data ─────────────────────────────────────────────────────────
@app.get("/api/current_data")
def get_current_data(
    year:     Optional[str] = None,
    scenario: Optional[str] = None,
):
    """All fact_vendas records (current + historical). Optionally filter by year/scenario."""
    if not DB_PATH.exists():
        return {"records": [], "meta": {}}

    conn = get_conn()
    clauses, params = [], []
    if year:
        clauses.append("year = ?"); params.append(year)
    if scenario:
        clauses.append("scenario = ?"); params.append(scenario)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(f"SELECT * FROM fact_vendas {where}", params).fetchall()
    conn.close()
    return {"records": [dict(r) for r in rows]}


# ── /api/dashboard/{name} ─────────────────────────────────────────────────────
@app.get("/api/dashboard/{name}")
def get_dashboard(
    name:  str,
    year:  str = Query("FY26"),
    month: str = Query("Mar"),
):
    """Return JSON blob for vendasdia | trademkt | produtos stored by scripts."""
    if not DB_PATH.exists():
        raise HTTPException(404, "Database not found")

    conn = get_conn()
    row = conn.execute(
        "SELECT data_json FROM dashboard_blobs WHERE dashboard_name=? AND year=? AND month=?",
        (name, year, month),
    ).fetchone()
    conn.close()

    if row:
        return JSONResponse(content=json.loads(row["data_json"]))

    # Try latest available month for this name/year
    conn = get_conn()
    row = conn.execute(
        "SELECT data_json FROM dashboard_blobs WHERE dashboard_name=? AND year=? ORDER BY month DESC LIMIT 1",
        (name, year),
    ).fetchone()
    conn.close()

    if row:
        return JSONResponse(content=json.loads(row["data_json"]))

    raise HTTPException(404, f"No data for '{name}' {year}/{month}")


# ── /api/cash-flow ────────────────────────────────────────────────────────────
@app.get("/api/cash-flow")
def get_cash_flow():
    """Return latest cash flow forecast blob."""
    if not DB_PATH.exists():
        raise HTTPException(404, "Database not found")

    conn = get_conn()
    row = conn.execute(
        "SELECT data_json FROM dashboard_blobs WHERE dashboard_name='cashflow' ORDER BY year DESC, month DESC LIMIT 1"
    ).fetchone()
    conn.close()

    if row:
        return JSONResponse(content=json.loads(row["data_json"]))
    raise HTTPException(404, "No cash flow forecast found — run generate_cash_flow_forecast.py first")


# ── /api/assumptions ──────────────────────────────────────────────────────────
@app.get("/api/assumptions")
def get_assumptions():
    if CFG_FILE.exists():
        return json.loads(CFG_FILE.read_text())
    return {}


@app.post("/api/assumptions")
def save_assumptions(body: Dict[str, Any]):
    CFG_FILE.parent.mkdir(parents=True, exist_ok=True)
    CFG_FILE.write_text(json.dumps(body, indent=2))
    return {"ok": True}


# ── /api/generate ─────────────────────────────────────────────────────────────
@app.post("/api/generate")
def generate_forecast(body: Dict[str, Any]):
    """Save assumptions and run the cash flow forecast script."""
    CFG_FILE.parent.mkdir(parents=True, exist_ok=True)
    CFG_FILE.write_text(json.dumps(body, indent=2))

    ob = str(body.get("opening_balance", 0))
    script = ROOT / "scripts" / "generate_cash_flow_forecast.py"
    result = subprocess.run(
        [sys.executable, str(script), "--opening-balance", ob],
        capture_output=True, text=True, timeout=120,
        env={**os.environ, "ASSUMPTIONS_FILE": str(CFG_FILE)},
    )
    if result.returncode != 0:
        raise HTTPException(500, detail={"ok": False, "error": result.stderr, "stdout": result.stdout})
    return {"ok": True, "stdout": result.stdout, "stderr": result.stderr}


# ── /api/status ───────────────────────────────────────────────────────────────
@app.get("/api/status")
def status():
    """Returns what data is available in the database."""
    if not DB_PATH.exists():
        return {"db": False}

    conn = get_conn()
    fact_count = conn.execute("SELECT COUNT(*) as n FROM fact_vendas").fetchone()["n"]
    blobs = conn.execute(
        "SELECT dashboard_name, year, month FROM dashboard_blobs ORDER BY year DESC, month DESC"
    ).fetchall()
    conn.close()
    return {
        "db": True,
        "fact_vendas_rows": fact_count,
        "blobs": [dict(r) for r in blobs],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("api_server:app", host="127.0.0.1", port=8000, reload=True)
