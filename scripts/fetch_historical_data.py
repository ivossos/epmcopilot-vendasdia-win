#!/usr/bin/env python3
"""
fetch_historical_data.py
------------------------
ONE-TIME seed load: fetches FY24 + FY25 full-year data from Oracle EPBCS
for the Vendas dashboard. Outputs data/historical_data.json.

Run once at setup (and again quarterly if historical data needs a refresh):
    python scripts/fetch_historical_data.py
    python scripts/fetch_historical_data.py --force   # overwrite even if file exists
"""
import argparse
import asyncio
import base64
import json
import sys
from datetime import datetime
from pathlib import Path

import httpx

# ── Credentials ────────────────────────────────────────────────────────────
mcp_path = Path.home() / ".cursor/mcp.json"
if not mcp_path.exists():
    print("Error: ~/.cursor/mcp.json not found", file=sys.stderr)
    sys.exit(1)
mcp  = json.load(open(mcp_path))
env  = mcp["mcpServers"]["epbcs-vendas"]["env"]
BASE_URL = env["EPBCS_VENDAS_URL"]
USER     = env["EPBCS_VENDAS_USER"]
PASS     = env["EPBCS_VENDAS_PASS"]

API    = f"{BASE_URL}/HyperionPlanning/rest/v3/applications/Vendas"
token  = base64.b64encode(f"{USER}:{PASS}".encode()).decode()
HEADERS = {
    "Authorization": f"Basic {token}",
    "Content-Type":  "application/json",
    "Accept":        "application/json",
}

PROJECT  = Path(__file__).resolve().parent.parent
OUT_PATH = PROJECT / "data" / "historical_data.json"

MAX_CONCURRENT = 8

# ── Historical years only ──────────────────────────────────────────────────
HISTORICAL_YEARS = ["FY24", "FY25"]

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

CENARIOS = [
    ("Real",          "Trabalho"),
    ("Orc",           "Oficial"),
    ("Orc",           "Trabalho"),
    ("Orc Original",  "Oficial"),
    ("Orc Original",  "Trabalho"),
]

FILIAIS = [
    "All BU", "01 - SVG", "02 - APS",
    "TOTAL CDM", "TOTAL PEP", "TOTAL SEP", "Total ACS", "000",
]

CATEGORIAS = [
    "Total Categoria", "All Categoria",
    "N01_7384", "N01_7756", "N01_4315",
]

ACCOUNTS = [
    "Total Venda", "Qtd Venda", "Lucratividade Total",
    "Custo Bruto Produto", "Custo Liquido Produto",
    "Promocao de Venda", "Impostos Venda", "Comissao",
    "Verba PDV", "Despesa",
]

POV_TEMPLATE = [
    None, None, None, None,        # cenario, versao, ano, filial
    "Valor Original",
    None,                          # categoria
    "Total Canal", "Total Comprador", "Total Fornecedor",
    "Total Negocio", "Total Produto", "Total CGO",
    "Total Centro de Resultado", "All Dia", "Total Modalidade",
]

def build_pov(cenario, versao, ano, filial, categoria):
    pov = POV_TEMPLATE.copy()
    pov[0]  = cenario
    pov[1]  = versao
    pov[2]  = ano
    pov[3]  = filial
    pov[5]  = categoria
    return pov


def is_valid(val):
    if val is None:
        return False
    s = str(val).strip()
    return bool(s) and s not in ("", "#MISSING", "Missing", "#ERROR")


async def query_batch(client, sem, pov, scenario_label, ano, filial, categoria):
    """One request: all accounts (rows) × all months (columns)."""
    body = {
        "gridDefinition": {
            "suppressMissingBlocks": False,
            "pov":     {"members": [[v] for v in pov]},
            "rows":    [{"members": [[acc]]} for acc in ACCOUNTS],
            "columns": [{"members": [[mo]]} for mo in MONTHS],
        }
    }
    async with sem:
        try:
            r = await client.post(
                f"{API}/plantypes/VendaDia/exportdataslice",
                headers=HEADERS, json=body, timeout=60,
            )
            if r.status_code != 200:
                print(f"  [WARN] {scenario_label}/{ano}/{filial}: HTTP {r.status_code}", file=sys.stderr)
                return []
            data = r.json()
        except Exception as exc:
            print(f"  [ERROR] {scenario_label}/{ano}/{filial}: {exc}", file=sys.stderr)
            return []

    rows_data   = data.get("rows", [])
    col_headers = data.get("columns", [])
    months = (col_headers[0] if (col_headers and isinstance(col_headers[0], list))
              else (col_headers or MONTHS))

    records = []
    for row in rows_data:
        acc  = row.get("headers", ["?"])[0]
        vals = row.get("data", [])
        for i, v in enumerate(vals):
            if i >= len(months):
                break
            if is_valid(v):
                try:
                    num = float(v)
                except (ValueError, TypeError):
                    continue
                records.append({
                    "scenario":  scenario_label,
                    "year":      ano,
                    "month":     months[i] if isinstance(months[i], str) else str(months[i]),
                    "filial":    filial,
                    "categoria": categoria,
                    "account":   acc,
                    "value":     num,
                })
    return records


async def fetch_historical():
    sem   = asyncio.Semaphore(MAX_CONCURRENT)
    tasks = []

    async with httpx.AsyncClient() as client:
        for cenario, versao in CENARIOS:
            lbl = f"{cenario}/{versao}"
            for ano in HISTORICAL_YEARS:
                for cat in CATEGORIAS:
                    for fil in FILIAIS:
                        pov = build_pov(cenario, versao, ano, fil, cat)
                        tasks.append(
                            query_batch(client, sem, pov, lbl, ano, fil, cat)
                        )

        total = len(tasks)
        print(f"  → {total} queries ({len(HISTORICAL_YEARS)} years × "
              f"{len(CENARIOS)} scenarios × {len(FILIAIS)} filiais × "
              f"{len(CATEGORIAS)} categorias) …")
        results = await asyncio.gather(*tasks, return_exceptions=True)

    all_records = []
    for r in results:
        if isinstance(r, list):
            all_records.extend(r)
        elif isinstance(r, Exception):
            print(f"  [ERROR] {r}", file=sys.stderr)
    return all_records


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true",
                    help="Re-fetch even if historical_data.json already exists")
    args = ap.parse_args()

    if OUT_PATH.exists() and not args.force:
        existing = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        gen = existing.get("meta", {}).get("generated_at", "unknown")
        print(f"Historical data already exists (generated: {gen}).")
        print("Use --force to re-fetch.")
        return

    print(f"Fetching historical data for years: {HISTORICAL_YEARS} …")
    records = asyncio.run(fetch_historical())

    output = {
        "meta": {
            "years":        HISTORICAL_YEARS,
            "scenarios":    [f"{c}/{v}" for c, v in CENARIOS],
            "generated_at": datetime.now().strftime("%Y-%m-%dT%H:%M:%SZ"),
            "record_count": len(records),
            "source":       "EPBCS VendaDia",
            "note":         "Seed load — re-run with --force to refresh",
        },
        "records": records,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(output, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved {len(records):,} records → {OUT_PATH}")

    # ── Write to SQLite fact_vendas ───────────────────────────────────────────
    import sqlite3
    db_path = PROJECT / "data" / "vendas_data.db"
    conn = sqlite3.connect(db_path)
    conn.execute("""CREATE TABLE IF NOT EXISTS fact_vendas (
        scenario TEXT, year TEXT, month TEXT, filial TEXT,
        categoria TEXT, account TEXT, value REAL)""")
    for year_val in HISTORICAL_YEARS:
        conn.execute("DELETE FROM fact_vendas WHERE year = ?", (year_val,))
    conn.executemany(
        "INSERT INTO fact_vendas (scenario, year, month, filial, categoria, account, value) VALUES (?,?,?,?,?,?,?)",
        [(r["scenario"], r["year"], r["month"], r["filial"], r["categoria"], r["account"], r["value"]) for r in records],
    )
    conn.commit()
    conn.close()
    print(f"Saved {len(records):,} records → fact_vendas (SQLite)")


if __name__ == "__main__":
    main()
