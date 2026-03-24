# EPM Copilot — Nova Arquitetura do Sistema (Windows)

**Grupo Savegnago · TI · Março 2026**

> **Status: Aprovado — versão Windows. Esta é a distribuição oficial para estações Windows do Grupo Savegnago.**

---

## O que é

Dashboard interno de vendas com assistente de IA integrado ao Oracle EPBCS. Esta versão é adaptada para ambiente **Windows 10/11** e substitui o dashboard legado. Usa `python` (não `python3`) e inclui scripts `.bat` / `.ps1` para inicialização.

---

## Diagrama 1 — Fluxo de dados

```mermaid
flowchart LR
    EPBCS["☁️ Oracle EPBCS\n(REST API v3)"]

    subgraph ETL["Scripts Python (agendados)"]
        S1["fetch_current_data.py\nAno corrente"]
        S2["fetch_vendasdia_data.py\nAcompanhamento diário"]
        S3["fetch_produtos_data.py\nAnálise de produtos"]
        S4["export_trade_mkt_json.py\nTrade Marketing"]
        S5["fetch_historical_data.py\nFY24+FY25 (uma vez)"]
    end

    subgraph DB["vendas_data.db (SQLite — fonte única)"]
        T1["fact_vendas\nFY24 · FY25 · FY26"]
        T2["dashboard_blobs\nvendasdia · trademkt\nprodutos · cashflow"]
    end

    subgraph API["FastAPI :8000"]
        E1["/api/current_data"]
        E2["/api/dashboard/{nome}"]
        E3["/api/cash-flow"]
        E4["/api/generate"]
    end

    subgraph VITE["Vite :5173 (proxy + middleware)"]
        V1["/api/chat → Claude + MCP"]
        V2["/api/mcp-status"]
        V3["todo /api/* → FastAPI"]
    end

    subgraph FRONT["Dashboard React"]
        APP["App.jsx\n(filtros globais)"]
    end

    subgraph AI["Assistente IA"]
        MCP["MCP Server\n:3001"]
        CLAUDE["Claude Opus\n(Anthropic API)"]
    end

    USER["👤 Usuário"]

    EPBCS --> ETL
    ETL --> T1
    ETL --> T2
    T1 --> E1
    T2 --> E2
    T2 --> E3
    E1 --> VITE
    E2 --> VITE
    E3 --> VITE
    E4 --> VITE
    VITE --> APP
    APP --> USER
    USER -->|chat| V1
    V1 <-->|ferramentas| MCP
    MCP <-->|REST API| EPBCS
```

---

## Diagrama 2 — Componentes do dashboard

```mermaid
flowchart TB
    subgraph BROWSER["Navegador"]
        subgraph TABS["Abas"]
            T1["📅 Vendas Dia"]
            T2["🛒 Produtos"]
            T3["📊 Vendas e KPIs"]
            T4["📈 Desempenho Gauges"]
            T5["💰 Fluxo de Caixa 90d"]
            T6["🏪 Trade Mkt"]
            T7["🗺️ Perf. Regional"]
            T8["📦 Análise Cat."]
        end
        CHAT["💬 Chat IA\n(flutuante)"]
        FILTERS["Filtros globais\nAno · Mês · Cenário · Filial"]
    end

    subgraph APIS["FastAPI :8000"]
        A1["/api/current_data\nfact_vendas (FY24+FY25+FY26)"]
        A2["/api/dashboard/vendasdia"]
        A3["/api/dashboard/trademkt"]
        A4["/api/dashboard/produtos"]
        A5["/api/cash-flow"]
        A6["/api/generate\n(gera forecast)"]
    end

    CHAT_API["/api/chat\n(Vite middleware — Claude + MCP)"]

    T1 --> A2
    T2 --> A4
    T3 --> A1
    T4 --> A1
    T5 --> A5
    T6 --> A3
    T7 --> A1
    T8 --> A1
    CHAT --> CHAT_API
    FILTERS -.->|filtra| TABS
```

---

## Componentes

| Componente | Tecnologia | Função |
|---|---|---|
| Dashboard | React + Vite (porta 5173) | Interface web com 8 abas de análise |
| FastAPI | Python 3 (porta 8000) | Serve todos os dados do SQLite |
| Scripts ETL | Python 3 | Busca dados no EPBCS e grava no SQLite |
| Banco de dados | SQLite (`vendas_data.db`) | Fonte única de dados — sem arquivos JSON soltos |
| Chat / MCP | Vite middleware + Claude Opus | Perguntas em português com acesso ao EPBCS |
| MCP Server | Python (porta 3001) | Ponte entre a IA e o EPBCS em tempo real |

---

## Banco de dados SQLite

Arquivo: `data/vendas_data.db`

| Tabela | Conteúdo | Populada por |
|---|---|---|
| `fact_vendas` | Todos os registros de vendas (FY24, FY25, FY26) por cenário, filial, categoria, conta | `fetch_current_data.py`, `fetch_historical_data.py` |
| `dashboard_blobs` | Blobs JSON por dashboard: `vendasdia`, `trademkt`, `produtos`, `cashflow` | Scripts ETL + `generate_cash_flow_forecast.py` |

Não existem mais arquivos JSON soltos em `data/`. Todo dado passa pelo SQLite.

---

## Endpoints da API (FastAPI :8000)

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/current_data` | Todos os registros de `fact_vendas` (filtros: `year`, `scenario`) |
| GET | `/api/dashboard/vendasdia` | Acompanhamento diário (params: `year`, `month`) |
| GET | `/api/dashboard/trademkt` | Trade marketing (params: `year`, `month`) |
| GET | `/api/dashboard/produtos` | Análise de produtos (params: `year`, `month`) |
| GET | `/api/cash-flow` | Previsão de fluxo de caixa (último gerado) |
| GET | `/api/status` | Status do banco: tabelas, contagens, blobs disponíveis |
| GET | `/api/assumptions` | Premissas do forecast |
| POST | `/api/assumptions` | Salva premissas |
| POST | `/api/generate` | Salva premissas e executa o forecast |

Endpoints de chat (mantidos no Vite middleware por dependerem do SDK Node.js):

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/api/chat` | Claude Opus + ferramentas MCP |
| GET | `/api/mcp-status` | Status da conexão com o MCP Server |

---

## Abas do dashboard

- **Vendas Dia** — acompanhamento diário por filial, canal e categoria
- **Produtos** — ranking de produtos por setor
- **Vendas & KPIs** — visão mensal com cenários Real vs Orçado
- **Desempenho Gauges** — mesmas lojas vs novas lojas
- **Fluxo de Caixa** — previsão rolling de 90 dias
- **Trade Mkt** — análise por filial, setor e fornecedor
- **Perf. Regional / Análise Cat.** — telas de apoio
- **Chat IA** — perguntas em linguagem natural sobre o EPBCS

---

## Atualização dos dados

Scripts a rodar para atualizar cada fonte:

```bash
python scripts/fetch_historical_data.py      # FY24+FY25 — rodar só na primeira vez ou com --force
python scripts/fetch_current_data.py         # FY26 — rodar diariamente
python scripts/fetch_vendasdia_data.py       # acompanhamento diário
python scripts/fetch_produtos_data.py        # análise de produtos
python scripts/export_trade_mkt_json.py      # trade marketing
python scripts/generate_cash_flow_forecast.py  # previsão de caixa
```

Todos os scripts gravam direto no SQLite. Nenhum arquivo JSON intermediário.

---

## Por que essa arquitetura foi adotada

Esta arquitetura foi escolhida após avaliação das alternativas (Power BI embarcado, API gateway dedicado) pelos seguintes motivos:

**Fonte única de dados:** todo dado vive no SQLite. Sem arquivos JSON soltos, sem inconsistências entre o que o script gerou e o que a API serve.

**Simplicidade operacional:** sem banco de dados externo, sem servidor em produção. Qualquer desenvolvedor consegue rodar o ambiente em minutos.

**Zero infraestrutura nova:** roda em qualquer máquina com Node.js e Python 3. Os únicos serviços externos são o EPBCS (já existente) e a API da Anthropic (pay-per-use).

**Atualização incremental:** os scripts buscam apenas o delta necessário e gravam no SQLite por ano, sem recargas completas.

**IA sem risco:** o assistente Claude acessa o EPBCS em modo somente leitura por padrão. Execução de jobs requer confirmação explícita.

**Extensível:** novas abas e novas fontes de dados não exigem mudança de infraestrutura.

---

## Como iniciar

**Opção 1 — script automático (recomendado):**

```bat
REM CMD
start.bat

REM PowerShell
.\start.ps1

REM Com MCP server (acesso ao EPBCS em tempo real):
start.bat --mcp
.\start.ps1 -Mcp
```

**Opção 2 — manual (um terminal por serviço):**

```bat
REM Terminal 1 — FastAPI
python scripts\api_server.py

REM Terminal 2 — Dashboard
cd dashboard-react
npm run dev

REM Terminal 3 — MCP (opcional)
python epbcs_vendas_mcp_http.py
```

**Atualizar dados do EPBCS:**

```bat
update_data.bat
```

---

## Requisitos (Windows)

| Requisito | Versão / Observação |
|---|---|
| Windows | 10 ou 11 (64-bit) |
| Node.js | 20+ — [nodejs.org](https://nodejs.org) |
| Python | 3.10+ — [python.org](https://python.org) — marcar **"Add to PATH"** na instalação |
| fastapi + uvicorn | `pip install fastapi uvicorn` |
| Acesso à rede (EPBCS) | rede interna |
| ANTHROPIC_API_KEY | chave válida em `.env.local` |

---

## Segurança

- Credenciais do EPBCS ficam em variável de ambiente ou `~/.cursor/mcp.json` — nunca no código-fonte.
- A chave Anthropic fica em `.env.local` (excluído do git via `.gitignore`).
- O dashboard roda localmente; não há exposição pública.
- A IA não tem permissão de escrita no EPBCS por padrão.
