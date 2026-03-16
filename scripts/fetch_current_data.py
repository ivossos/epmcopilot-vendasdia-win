#!/usr/bin/env python3
"""
fetch_current_data.py
---------------------
RUNTIME delta load: fetches current-year data from Oracle EPBCS.
Outputs data/current_data.json.

Three runtime variables (all auto-resolved from EPBCS substitution vars
if not provided on the command line):

    --ano   Year member, e.g. FY26   (subst var: Ano_Realizado)
    --mes   Period member, e.g. Mar  (subst var: Mes_Realizado)
    --dia   Day-of-month, e.g. 15    (subst var: Dia_Realizado)

Usage:
    python scripts/fetch_current_data.py              # uses subst vars
    python scripts/fetch_current_data.py --mes Mar --ano FY26 --dia 15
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
OUT_PATH = PROJECT / "data" / "current_data.json"

MAX_CONCURRENT = 8

# ── Dimensions ─────────────────────────────────────────────────────────────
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


def is_valid(val):
    if val is None:
        return False
    s = str(val).strip()
    return bool(s) and s not in ("", "#MISSING", "Missing", "#ERROR")


# ── Substitution variables ──────────────────────────────────────────────────
async def fetch_subst_vars(client):
    """Read runtime vars from EPBCS (Ano_Realizado, Mes_Realizado, Dia_Realizado)."""
    try:
        r = await client.get(f"{API}/substitutionvariables", headers=HEADERS, timeout=30)
        if r.status_code == 200:
            data  = r.json()
            items = data.get("items", data) if isinstance(data, dict) else data
            if isinstance(items, list):
                return {sv["name"]: sv["value"] for sv in items
                        if "name" in sv and "value" in sv}
    except Exception as exc:
        print(f"  [WARN] substitution vars: {exc}", file=sys.stderr)
    return {}


# ── Query ───────────────────────────────────────────────────────────────────
async def query_batch(client, sem, cenario, versao, ano, filial, categoria):
    """One request: all accounts × all months for a single (scenario, year, filial, categoria)."""
    pov = [
        cenario, versao, ano, filial,
        "Valor Original",
        categoria,
        "Total Canal", "Total Comprador", "Total Fornecedor",
        "Total Negocio", "Total Produto", "Total CGO",
        "Total Centro de Resultado", "All Dia", "Total Modalidade",
    ]
    body = {
        "gridDefinition": {
            "suppressMissingBlocks": False,
            "pov":     {"members": [[v] for v in pov]},
            "rows":    [{"members": [[acc]]} for acc in ACCOUNTS],
            "columns": [{"members": [[mo]]} for mo in MONTHS],
        }
    }
    lbl = f"{cenario}/{versao}"
    async with sem:
        try:
            r = await client.post(
                f"{API}/plantypes/VendaDia/exportdataslice",
                headers=HEADERS, json=body, timeout=60,
            )
            if r.status_code != 200:
                print(f"  [WARN] {lbl}/{ano}/{filial}: HTTP {r.status_code}", file=sys.stderr)
                return []
            data = r.json()
        except Exception as exc:
            print(f"  [ERROR] {lbl}/{ano}/{filial}: {exc}", file=sys.stderr)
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
                    "scenario":  lbl,
                    "year":      ano,
                    "month":     months[i] if isinstance(months[i], str) else str(months[i]),
                    "filial":    filial,
                    "categoria": categoria,
                    "account":   acc,
                    "value":     num,
                })
    return records


async def fetch_current(ano):
    sem   = asyncio.Semaphore(MAX_CONCURRENT)
    tasks = []

    async with httpx.AsyncClient() as client:
        for cenario, versao in CENARIOS:
            for cat in CATEGORIAS:
                for fil in FILIAIS:
                    tasks.append(
                        query_batch(client, sem, cenario, versao, ano, fil, cat)
                    )

        total = len(tasks)
        print(f"  → {total} queries (year={ano}, "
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


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ano", default=None, help="Year member, e.g. FY26 (default: Ano_Realizado subst var)")
    ap.add_argument("--mes", default=None, help="Period member, e.g. Mar (default: Mes_Realizado subst var)")
    ap.add_argument("--dia", default=None, type=int, help="Day of month, e.g. 15 (default: Dia_Realizado subst var)")
    args = ap.parse_args()

    # ── Resolve runtime vars (CLI overrides subst vars) ──────────────────
    async def resolve_and_fetch():
        async with httpx.AsyncClient() as client:
            print("  → reading substitution variables …")
            subst = await fetch_subst_vars(client)

        ano = args.ano or subst.get("Ano_Realizado", "FY26")
        mes = args.mes or subst.get("Mes_Realizado", "Jan")
        dia = args.dia or int(subst.get("Dia_Realizado", 1))

        print(f"Runtime vars  →  ano={ano}  mes={mes}  dia={dia}")
        print(f"  (source: {'CLI args' if args.ano else 'EPBCS subst vars'})")

        records = await fetch_current(ano)

        output = {
            "meta": {
                "ano":          ano,
                "mes":          mes,
                "dia":          dia,
                "generated_at": datetime.now().strftime("%Y-%m-%dT%H:%M:%SZ"),
                "record_count": len(records),
                "source":       "EPBCS VendaDia",
                "note":         "Delta load — run daily or on demand",
            },
            "records": records,
        }
        return output

    output = asyncio.run(resolve_and_fetch())

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(output, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved {len(output['records']):,} records → {OUT_PATH}")
    print(f"  ano={output['meta']['ano']}  mes={output['meta']['mes']}  dia={output['meta']['dia']}")


if __name__ == "__main__":
    main()
