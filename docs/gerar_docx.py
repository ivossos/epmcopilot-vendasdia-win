"""Gera arquitetura-ti.docx a partir do conteúdo atualizado."""
from docx import Document
from docx.shared import Pt, RGBColor, Inches, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT  = os.path.join(HERE, "arquitetura-ti.docx")

doc = Document()

for section in doc.sections:
    section.top_margin    = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin   = Cm(3)
    section.right_margin  = Cm(3)

RED  = RGBColor(0xA2, 0x05, 0x13)
DARK = RGBColor(0x1a, 0x1c, 0x1c)

def h2(text):
    p = doc.add_heading(text, level=2)
    for run in p.runs:
        run.font.color.rgb = RED
        run.font.size = Pt(13)
    return p

def body(text):
    p = doc.add_paragraph(text)
    p.paragraph_format.space_after = Pt(6)
    for run in p.runs:
        run.font.size = Pt(11)
    return p

def bullet(text, bold_prefix=None):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_after = Pt(3)
    if bold_prefix:
        r = p.add_run(bold_prefix); r.bold = True; r.font.size = Pt(11)
        p.add_run(text).font.size = Pt(11)
    else:
        p.add_run(text).font.size = Pt(11)
    return p

def add_table(headers, rows, col_widths=None):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = 'Table Grid'
    hdr = t.rows[0]
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        cell.text = h
        run = cell.paragraphs[0].runs[0]
        run.bold = True; run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        tc = cell._tc; tcPr = tc.get_or_add_tcPr()
        shd = OxmlElement('w:shd')
        shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), 'A20513')
        tcPr.append(shd)
    for ri, row_data in enumerate(rows):
        row = t.rows[ri + 1]
        for ci, val in enumerate(row_data):
            row.cells[ci].text = val
            row.cells[ci].paragraphs[0].runs[0].font.size = Pt(10)
    doc.add_paragraph()

def code(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(1)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(text)
    run.font.name = 'Courier New'; run.font.size = Pt(9); run.font.color.rgb = DARK
    return p

# ── Cover ─────────────────────────────────────────────────────────────────────
doc.add_paragraph()
title_p = doc.add_paragraph()
title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = title_p.add_run("EPM Copilot — Nova Arquitetura do Sistema")
r.bold = True; r.font.size = Pt(22); r.font.color.rgb = RED

sub_p = doc.add_paragraph()
sub_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
sub_p.add_run("Grupo Savegnago · TI · Março 2026").font.size = Pt(12)

status_p = doc.add_paragraph()
status_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = status_p.add_run("Status: Aprovado — arquitetura oficial adotada a partir de março de 2026")
r.bold = True; r.font.size = Pt(11); r.font.color.rgb = RED
doc.add_paragraph()

# ── O que é ───────────────────────────────────────────────────────────────────
h2("O que é")
body("Dashboard interno de vendas com assistente de IA integrado ao Oracle EPBCS. Esta arquitetura substitui o dashboard legado e passa a ser a plataforma padrão de análise de vendas do Grupo Savegnago.")
doc.add_paragraph()

# ── Diagrama 1 ────────────────────────────────────────────────────────────────
h2("Diagrama 1 — Fluxo de dados")
d1 = os.path.join(HERE, "diagram1.png")
if os.path.exists(d1):
    doc.add_picture(d1, width=Inches(6))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
doc.add_paragraph()

# ── Diagrama 2 ────────────────────────────────────────────────────────────────
h2("Diagrama 2 — Componentes do dashboard")
d2 = os.path.join(HERE, "diagram2.png")
if os.path.exists(d2):
    doc.add_picture(d2, width=Inches(6))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
doc.add_paragraph()

# ── Componentes ───────────────────────────────────────────────────────────────
h2("Componentes")
add_table(
    ["Componente", "Tecnologia", "Função"],
    [
        ["Dashboard",   "React + Vite (porta 5173)",  "Interface web com 8 abas de análise"],
        ["FastAPI",     "Python 3 (porta 8000)",       "Serve todos os dados do SQLite"],
        ["Scripts ETL", "Python 3",                    "Busca dados no EPBCS e grava no SQLite"],
        ["Banco",       "SQLite (vendas_data.db)",     "Fonte única de dados — sem arquivos JSON soltos"],
        ["Chat / MCP",  "Vite middleware + Claude Opus","Perguntas em português com acesso ao EPBCS"],
        ["MCP Server",  "Python (porta 3001)",         "Ponte entre a IA e o EPBCS em tempo real"],
    ]
)

# ── Banco de dados ────────────────────────────────────────────────────────────
h2("Banco de dados SQLite")
body("Arquivo: data/vendas_data.db")
add_table(
    ["Tabela", "Conteúdo", "Populada por"],
    [
        ["fact_vendas",       "Registros de vendas FY24, FY25, FY26 por cenário, filial, categoria, conta", "fetch_current_data.py, fetch_historical_data.py"],
        ["dashboard_blobs",   "Blobs JSON: vendasdia, trademkt, produtos, cashflow",                        "Scripts ETL + generate_cash_flow_forecast.py"],
    ]
)
body("Não existem mais arquivos JSON soltos em data/. Todo dado passa pelo SQLite.")
doc.add_paragraph()

# ── Endpoints ─────────────────────────────────────────────────────────────────
h2("Endpoints da API (FastAPI :8000)")
add_table(
    ["Método", "Endpoint", "Descrição"],
    [
        ["GET",  "/api/current_data",          "fact_vendas completo (filtros: year, scenario)"],
        ["GET",  "/api/dashboard/vendasdia",   "Acompanhamento diário (params: year, month)"],
        ["GET",  "/api/dashboard/trademkt",    "Trade marketing (params: year, month)"],
        ["GET",  "/api/dashboard/produtos",    "Análise de produtos (params: year, month)"],
        ["GET",  "/api/cash-flow",             "Previsão de fluxo de caixa (último gerado)"],
        ["GET",  "/api/status",                "Status: tabelas, contagens, blobs disponíveis"],
        ["POST", "/api/generate",              "Salva premissas e executa o forecast"],
    ]
)
body("Endpoints de chat (Vite middleware — dependem do SDK Node.js):")
add_table(
    ["Método", "Endpoint", "Descrição"],
    [
        ["POST", "/api/chat",       "Claude Opus + ferramentas MCP"],
        ["GET",  "/api/mcp-status", "Status da conexão com o MCP Server"],
    ]
)

# ── Abas ──────────────────────────────────────────────────────────────────────
h2("Abas do dashboard")
abas = [
    ("Vendas Dia",         "acompanhamento diário por filial, canal e categoria"),
    ("Produtos",           "ranking de produtos por setor"),
    ("Vendas & KPIs",      "visão mensal com cenários Real vs Orçado"),
    ("Desempenho Gauges",  "mesmas lojas vs novas lojas"),
    ("Fluxo de Caixa",     "previsão rolling de 90 dias"),
    ("Trade Mkt",          "análise por filial, setor e fornecedor"),
    ("Perf. Regional / Análise Cat.", "telas de apoio"),
    ("Chat IA",            "perguntas em linguagem natural sobre o EPBCS"),
]
for nome, desc in abas:
    bullet(f" — {desc}", bold_prefix=nome)
doc.add_paragraph()

# ── Atualização dos dados ─────────────────────────────────────────────────────
h2("Atualização dos dados")
body("Scripts a rodar para atualizar cada fonte (todos gravam direto no SQLite):")
code(
    "python3 scripts/fetch_historical_data.py        # FY24+FY25 — só na primeira vez ou --force\n"
    "python3 scripts/fetch_current_data.py           # FY26 — rodar diariamente\n"
    "python3 scripts/fetch_vendasdia_data.py         # acompanhamento diário\n"
    "python3 scripts/fetch_produtos_data.py          # análise de produtos\n"
    "python3 scripts/export_trade_mkt_json.py        # trade marketing\n"
    "python3 scripts/generate_cash_flow_forecast.py  # previsão de caixa"
)

# ── Por que esta arquitetura ──────────────────────────────────────────────────
h2("Por que esta arquitetura foi adotada")
body("Escolhida após avaliação das alternativas (Power BI embarcado, API gateway dedicado):")
bullet("todo dado vive no SQLite. Sem arquivos JSON soltos, sem inconsistências.", bold_prefix="Fonte única: ")
bullet("sem banco externo, sem servidor em produção. Ambiente em minutos.", bold_prefix="Simplicidade: ")
bullet("Node.js + Python 3. Serviços externos: só EPBCS e Anthropic (pay-per-use).", bold_prefix="Zero infra nova: ")
bullet("scripts buscam apenas o delta necessário; gravam por ano no SQLite.", bold_prefix="Incremental: ")
bullet("Claude acessa EPBCS em modo leitura; jobs requerem confirmação.", bold_prefix="IA sem risco: ")
doc.add_paragraph()

# ── Como iniciar ──────────────────────────────────────────────────────────────
h2("Como iniciar")
code(
    "# 1. API de dados (FastAPI)\n"
    "python3 scripts/api_server.py\n"
    "# → http://127.0.0.1:8000\n\n"
    "# 2. Dashboard (React + Vite)\n"
    "cd dashboard-react && npm install && npm run dev\n"
    "# → http://localhost:5173\n\n"
    "# 3. Chat com EPBCS ao vivo (opcional)\n"
    "python3 epbcs_vendas_mcp_http.py\n"
    "# → http://127.0.0.1:3001"
)

# ── Requisitos ────────────────────────────────────────────────────────────────
h2("Requisitos")
add_table(
    ["Requisito", "Versão / Observação"],
    [
        ["Node.js",              "20+"],
        ["Python",               "3.10+"],
        ["fastapi + uvicorn",    "pip install fastapi uvicorn"],
        ["Acesso à rede (EPBCS)","rede interna"],
        ["ANTHROPIC_API_KEY",    ".env.local (excluído do git)"],
    ]
)

# ── Segurança ─────────────────────────────────────────────────────────────────
h2("Segurança")
bullet("Credenciais do EPBCS em variável de ambiente ou ~/.cursor/mcp.json — nunca no código-fonte.")
bullet("Chave Anthropic em .env.local (excluído do git via .gitignore).")
bullet("Dashboard roda localmente; sem exposição pública.")
bullet("IA sem permissão de escrita no EPBCS por padrão.")

doc.save(OUT)
print(f"Salvo: {OUT}")
