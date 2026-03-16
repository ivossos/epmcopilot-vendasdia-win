#!/usr/bin/env python3
"""
HTTP transport wrapper for EPBCS Vendas MCP Server.
Runs the same tools as epbcs_vendas_mcp.py but via streamable-http on port 3001.
Endpoint: http://127.0.0.1:3001/mcp
"""
import importlib.util
import os

_dir = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location(
    "epbcs_vendas_mcp",
    os.path.join(_dir, "epbcs_vendas_mcp.py"),
)
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)   # registers all tools; __main__ block is skipped

_mod.mcp.settings.port = 3001
_mod.mcp.run(transport="streamable-http")
