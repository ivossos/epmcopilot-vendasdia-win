#!/usr/bin/env python3
"""
Start the EPBCS Vendas MCP HTTP server on port 3001.
Loads credentials from ~/.cursor/mcp.json if env vars are not set.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
env = os.environ.copy()

mcp_path = Path.home() / ".cursor/mcp.json"
if mcp_path.exists():
    cfg = json.loads(mcp_path.read_text())
    epbcs = cfg.get("mcpServers", {}).get("epbcs-vendas", {}).get("env", {})
    env.update({k: str(v) for k, v in epbcs.items() if k and v})
elif not env.get("EPBCS_VENDAS_USER") or not env.get("EPBCS_VENDAS_PASS"):
    print("⚠️  Crie ~/.cursor/mcp.json com epbcs-vendas.env ou defina EPBCS_VENDAS_*", file=sys.stderr)
    sys.exit(1)

subprocess.run([sys.executable, "epbcs_vendas_mcp_http.py"], cwd=root, env=env)
