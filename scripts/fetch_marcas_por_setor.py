#!/usr/bin/env python3
"""
fetch_marcas_por_setor.py
-------------------------
Consulta quais marcas (fornecedores) performam melhor em:
  - Mercearia (N01_7756)
  - Bebidas (N01_8526)
  - Laticínios (N01_7392)
  - Congelados (N01_7389 = Frios, inclui Empanados congelados)

Usa Total Venda como métrica de performance.
Cenário: Real/Trabalho, Mar/FY26.
Saída: data/marcas_por_setor.json
"""
import asyncio
import base64
import json
import sys
from pathlib import Path

import httpx

# ── Credentials ───────────────────────────────────────────────────────────────
mcp_path = Path.home() / ".cursor/mcp.json"
if not mcp_path.exists():
    print("Error: ~/.cursor/mcp.json not found", file=sys.stderr)
    sys.exit(1)

mcp = json.load(open(mcp_path))
env = mcp["mcpServers"]["epbcs-vendas"]["env"]
BASE_URL = env["EPBCS_VENDAS_URL"]
USER = env["EPBCS_VENDAS_USER"]
PASS = env["EPBCS_VENDAS_PASS"]

APP = "Vendas"
API = f"{BASE_URL}/HyperionPlanning/rest/v3/applications/{APP}"
token = base64.b64encode(f"{USER}:{PASS}".encode()).decode()
HEADERS = {
    "Authorization": f"Basic {token}",
    "Content-Type": "application/json",
    "Accept": "application/json",
}

PROJECT = Path(__file__).resolve().parent.parent
OUT_PATH = PROJECT / "data" / "marcas_por_setor.json"

# ── Setores de interesse ───────────────────────────────────────────────────────
SETORES = {
    "Mercearia": "N01_7756",
    "Bebidas": "N01_17344",   # Bebidas não alcoólicas (N01_8526 pode não ter dados)
    "Laticínios": "N01_7392",
    "Congelados": "N01_7389",  # Frios (inclui Empanados congelados)
}

MES = "Mar"
ANO = "FY26"
CENARIO = "Real"
VERSAO = "Trabalho"


def pov_marcas(setor: str):
    """POV com Setor variável, Fornecedor vai em columns."""
    return [
        CENARIO, VERSAO, ANO,
        "All BU",
        "Valor Original",
        setor,
        "Total Canal",
        "Total Comprador",
        "Total Negocio",
        "Total Produto",
        "Total CGO",
        "Total Centro de Resultado",
        "Total Modalidade",
        MES,
        "All Dia",
    ]


def is_valid(val):
    return val is not None and str(val).strip() not in ("", "#MISSING", "Missing", "#ERROR")


async def query_fornecedores_slice(client, setor_code: str, col_members: list, tag: str):
    """Query Total Venda by Fornecedor for a given Setor."""
    body = {
        "gridDefinition": {
            "suppressMissingBlocks": False,
            "pov": {"members": [[v] for v in pov_marcas(setor_code)]},
            "rows": [{"members": [["Total Venda"]]}],
            "columns": [{"members": [[c]] for c in col_members}],
        }
    }
    try:
        r = await client.post(
            f"{API}/plantypes/VendaDia/exportdataslice",
            headers=HEADERS, json=body, timeout=180,
        )
        if r.status_code != 200:
            print(f"  [WARN] {tag} HTTP {r.status_code}: {r.text[:400]}", file=sys.stderr)
            return []
        data = r.json()
    except Exception as exc:
        print(f"  [ERROR] {tag}: {exc}", file=sys.stderr)
        return []

    rows_data = data.get("rows", [])
    col_headers = data.get("columns", [])
    cols = col_headers[0] if (col_headers and isinstance(col_headers[0], list)) else col_members

    records = []
    for row in rows_data:
        vals = row.get("data", [])
        for i, v in enumerate(vals):
            if i >= len(cols):
                break
            if is_valid(v):
                try:
                    num = float(v)
                    if num > 0:
                        records.append({
                            "fornecedor": cols[i] if isinstance(cols[i], str) else str(cols[i]),
                            "value": num,
                        })
                except (ValueError, TypeError):
                    continue
    return records


async def main():
    print("Marcas (Fornecedores) por Setor — Mar/FY26 Real/Trabalho")
    print("=" * 60)

    # Usar IDescendants para obter todos os fornecedores folha de uma vez
    # Se falhar por timeout, usaremos batches
    col_members = ["IDescendants(All Fornecedor)"]

    result = {}
    async with httpx.AsyncClient() as client:
        for setor_nome, setor_code in SETORES.items():
            print(f"\nConsultando {setor_nome} ({setor_code})...", end=" ", flush=True)
            recs = await query_fornecedores_slice(
                client, setor_code, col_members, f"marcas_{setor_code}"
            )
            if not recs:
                # Fallback: tentar com Total Fornecedor (agregado)
                print("(IDescendants vazio, tentando Total Fornecedor)...", end=" ", flush=True)
                recs = await query_fornecedores_slice(
                    client, setor_code, ["Total Fornecedor"], f"marcas_{setor_code}_tot"
                )
                if recs:
                    result[setor_nome] = {
                        "setor_code": setor_code,
                        "total_venda": recs[0]["value"],
                        "top_marcas": [{"fornecedor": "Total Fornecedor", "Total Venda": recs[0]["value"]}],
                        "note": "Apenas total agregado (consulta por fornecedor individual requer batches)",
                    }
                else:
                    result[setor_nome] = {"setor_code": setor_code, "top_marcas": [], "error": "Sem dados"}
            else:
                # Ordenar por valor, excluir All Fornecedor, pegar top 20
                recs_sorted = sorted(
                    [r for r in recs if r["fornecedor"] != "All Fornecedor"],
                    key=lambda x: -x["value"],
                )[:20]
                top20 = [
                    {"fornecedor": r["fornecedor"], "Total Venda": r["value"]}
                    for r in recs_sorted
                ]
                total = sum(r["value"] for r in recs)
                result[setor_nome] = {
                    "setor_code": setor_code,
                    "total_venda": total,
                    "total_fornecedores": len(recs),
                    "top_marcas": top20,
                }
            print(f"{len(recs)} fornecedores com venda" if recs else "sem dados")

    OUT_PATH.write_text(json.dumps(result, indent=2, ensure_ascii=False))
    print(f"\nSalvo: {OUT_PATH}")
    return result


if __name__ == "__main__":
    out = asyncio.run(main())
