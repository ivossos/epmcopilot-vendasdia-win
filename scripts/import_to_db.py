#!/usr/bin/env python3
"""
import_to_db.py
---------------
Imports data/*.json files into vendas_data.db (dashboard_blobs table).
Run after fetch_vendasdia_data.py to make data available via API.
"""
import json
import sqlite3
from pathlib import Path

PROJECT  = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT / "data"
DB_PATH  = DATA_DIR / "vendas_data.db"

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS dashboard_blobs (
            dashboard_name TEXT,
            year           TEXT,
            month          TEXT,
            data_json      TEXT,
            PRIMARY KEY (dashboard_name, year, month)
        )
    """)
    conn.commit()
    return conn

def import_file(name, path, year="FY26", month="Mar"):
    if not path.exists():
        print(f"  SKIP {path.name} (not found)")
        return
    data = json.loads(path.read_text(encoding="utf-8"))
    # Extract year/month from meta if available
    meta = data.get("meta", {})
    year  = meta.get("ano",  meta.get("year",  year))
    month = meta.get("mes",  meta.get("month", month))
    conn = get_conn()
    conn.execute(
        "INSERT OR REPLACE INTO dashboard_blobs (dashboard_name, year, month, data_json) VALUES (?,?,?,?)",
        (name, year, month, json.dumps(data))
    )
    conn.commit()
    conn.close()
    print(f"  OK  {name} → {year}/{month}  ({path.name})")

def main():
    print(f"Importing JSON files into {DB_PATH}\n")
    import_file("vendasdia",    DATA_DIR / "vendasdia_data.json")
    import_file("dashboard",    DATA_DIR / "dashboard_data.json")
    import_file("produtos",     DATA_DIR / "produtos_data.json")
    import_file("trademkt",     DATA_DIR / "trade_mkt.json")
    import_file("cashflow",     DATA_DIR / "cash_flow_forecast.json")
    import_file("acompanhamento", DATA_DIR / "acompanhamento_diario.json")

    # Verify
    conn = get_conn()
    rows = conn.execute("SELECT dashboard_name, year, month FROM dashboard_blobs").fetchall()
    conn.close()
    print(f"\n✅  {len(rows)} blobs no banco:")
    for r in rows:
        print(f"     {r[0]:20s}  {r[1]}  {r[2]}")

if __name__ == "__main__":
    main()
