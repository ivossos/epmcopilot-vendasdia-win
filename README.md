# EPM Copilot — Vendas Dia (Windows)

Dashboard de vendas com IA para **Windows 10/11** — Grupo Savegnago.

## Requisitos

- Windows 10 ou 11 (64-bit)
- [Node.js 20+](https://nodejs.org)
- [Python 3.10+](https://python.org) — marcar **"Add to PATH"** na instalação
- Acesso à rede interna (Oracle EPBCS)
- `ANTHROPIC_API_KEY` em `dashboard-react\.env.local`

## Instalação rápida

```bat
pip install -r requirements.txt
cd dashboard-react && npm install
```

## Iniciar

```bat
REM CMD — inicia FastAPI + Dashboard
start.bat

REM PowerShell
.\start.ps1

REM Com MCP (acesso ao EPBCS em tempo real)
start.bat --mcp
.\start.ps1 -Mcp
```

Acesse: **http://localhost:5173**

## Atualizar dados

```bat
update_data.bat
```

## Credenciais EPBCS

Crie o arquivo `%USERPROFILE%\.cursor\mcp.json`:

```json
{
  "mcpServers": {
    "epbcs-vendas": {
      "env": {
        "EPBCS_VENDAS_URL": "https://<seu-servidor>.epm.oraclecloud.com",
        "EPBCS_VENDAS_USER": "<usuario>",
        "EPBCS_VENDAS_PASS": "<senha>"
      }
    }
  }
}
```

## Repositório macOS/Linux

Versão original: [epmcopilot-vendasdia](https://github.com/ivossos/epmcopilot-vendas)
