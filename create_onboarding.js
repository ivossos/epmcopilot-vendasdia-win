const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, HeadingLevel, BorderStyle, WidthType,
  ShadingType, VerticalAlign, PageNumber, PageBreak, LevelFormat,
  ExternalHyperlink,
} = require('docx');
const fs = require('fs');

// ── Colours & helpers ──────────────────────────────────────────────────────
const RED   = 'C41E3A';
const DARK  = '1E293B';
const MUTED = '64748B';
const LIGHT = 'F8FAFC';
const WHITE = 'FFFFFF';

const border = (color = 'CCCCCC') => ({ style: BorderStyle.SINGLE, size: 1, color });
const borders = (c) => ({ top: border(c), bottom: border(c), left: border(c), right: border(c) });
const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

function h(text, level, color = DARK) {
  return new Paragraph({
    heading: level,
    children: [new TextRun({ text, color, font: 'Arial' })],
  });
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, font: 'Arial', size: 22, color: DARK, ...opts })],
  });
}

function bold(text, color = DARK) {
  return new TextRun({ text, bold: true, font: 'Arial', size: 22, color });
}

function bullet(text, level = 0) {
  return new Paragraph({
    numbering: { reference: 'bullets', level },
    spacing: { after: 80 },
    children: [new TextRun({ text, font: 'Arial', size: 22, color: DARK })],
  });
}

function tip(text) {
  const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: RED };
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [180, 9180],
    borders: { left: cellBorder, right: { style: BorderStyle.NONE }, top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE } },
    rows: [new TableRow({
      children: [
        new TableCell({
          width: { size: 180, type: WidthType.DXA },
          borders: noBorders,
          shading: { fill: 'FFF1F3', type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 80, right: 80 },
          children: [new Paragraph({ children: [new TextRun({ text: '💡', size: 22 })] })],
        }),
        new TableCell({
          width: { size: 9180, type: WidthType.DXA },
          borders: noBorders,
          shading: { fill: 'FFF1F3', type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text, font: 'Arial', size: 22, color: DARK })] })],
        }),
      ],
    })],
  });
}

function codeBlock(lines) {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [new TableRow({
      children: [new TableCell({
        width: { size: 9360, type: WidthType.DXA },
        borders: borders('E2E8F0'),
        shading: { fill: 'F1F5F9', type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 160, right: 160 },
        children: lines.map(l => new Paragraph({
          spacing: { after: 0 },
          children: [new TextRun({ text: l, font: 'Courier New', size: 18, color: '1E293B' })],
        })),
      })],
    })],
  });
}

function dataTable(headers, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({
        children: headers.map((h, i) => new TableCell({
          width: { size: widths[i], type: WidthType.DXA },
          borders: borders('C41E3A'),
          shading: { fill: RED, type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: h, bold: true, font: 'Arial', size: 20, color: WHITE })] })],
        })),
      }),
      ...rows.map((row, ri) => new TableRow({
        children: row.map((cell, ci) => new TableCell({
          width: { size: widths[ci], type: WidthType.DXA },
          borders: borders('E2E8F0'),
          shading: { fill: ri % 2 === 0 ? WHITE : 'F8FAFC', type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: cell, font: 'Arial', size: 20, color: DARK })] })],
        })),
      })),
    ],
  });
}

function space(n = 160) {
  return new Paragraph({ spacing: { after: n }, children: [] });
}

function divider() {
  return new Paragraph({
    spacing: { before: 160, after: 160 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 1 } },
    children: [],
  });
}

// ── Document ───────────────────────────────────────────────────────────────
const doc = new Document({
  numbering: {
    config: [
      {
        reference: 'bullets',
        levels: [
          { level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
          { level: 1, format: LevelFormat.BULLET, text: '\u25E6', alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 1080, hanging: 360 } } } },
        ],
      },
      {
        reference: 'numbers',
        levels: [
          { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
        ],
      },
    ],
  },

  styles: {
    default: { document: { run: { font: 'Arial', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 36, bold: true, color: RED, font: 'Arial' },
        paragraph: { spacing: { before: 320, after: 160 }, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 28, bold: true, color: DARK, font: 'Arial' },
        paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 24, bold: true, color: MUTED, font: 'Arial' },
        paragraph: { spacing: { before: 180, after: 80 }, outlineLevel: 2 } },
    ],
  },

  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
      },
    },

    headers: {
      default: new Header({
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 1 } },
            spacing: { after: 120 },
            children: [
              new TextRun({ text: 'EPM Copilot — Onboarding', font: 'Arial', size: 18, color: MUTED }),
              new TextRun({ text: '   |   ', font: 'Arial', size: 18, color: 'CCCCCC' }),
              new TextRun({ text: 'Grupo Savegnago', font: 'Arial', size: 18, bold: true, color: RED }),
            ],
          }),
        ],
      }),
    },

    footers: {
      default: new Footer({
        children: [
          new Paragraph({
            border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 1 } },
            spacing: { before: 120 },
            children: [
              new TextRun({ text: 'Confidencial — uso interno   ', font: 'Arial', size: 18, color: MUTED }),
              new TextRun({ text: 'Pág. ', font: 'Arial', size: 18, color: MUTED }),
              new TextRun({ children: [PageNumber.CURRENT], font: 'Arial', size: 18, color: MUTED }),
              new TextRun({ text: ' / ', font: 'Arial', size: 18, color: MUTED }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], font: 'Arial', size: 18, color: MUTED }),
            ],
          }),
        ],
      }),
    },

    children: [

      // ── CAPA ──────────────────────────────────────────────────────────────
      new Table({
        width: { size: 9360, type: WidthType.DXA },
        columnWidths: [9360],
        rows: [new TableRow({
          children: [new TableCell({
            width: { size: 9360, type: WidthType.DXA },
            borders: noBorders,
            shading: { fill: RED, type: ShadingType.CLEAR },
            margins: { top: 480, bottom: 480, left: 480, right: 480 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
                children: [new TextRun({ text: '🤖  EPM COPILOT', font: 'Arial', size: 48, bold: true, color: WHITE })] }),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
                children: [new TextRun({ text: 'Manual de Onboarding para Novos Consultores', font: 'Arial', size: 28, color: 'FFD0D8' })] }),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 },
                children: [new TextRun({ text: 'Grupo Savegnago  ·  Oracle EPBCS  ·  Plano VendaDia', font: 'Arial', size: 22, color: 'FFD0D8' })] }),
            ],
          })],
        })],
      }),

      space(240),

      new Table({
        width: { size: 9360, type: WidthType.DXA },
        columnWidths: [4580, 4580, 200],
        rows: [new TableRow({
          children: [
            new TableCell({
              width: { size: 4580, type: WidthType.DXA },
              borders: borders('E2E8F0'),
              shading: { fill: LIGHT, type: ShadingType.CLEAR },
              margins: { top: 120, bottom: 120, left: 180, right: 180 },
              children: [
                new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Versão', font: 'Arial', size: 18, color: MUTED })] }),
                new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: '1.0  —  Março 2026', font: 'Arial', size: 22, bold: true, color: DARK })] }),
              ],
            }),
            new TableCell({
              width: { size: 4580, type: WidthType.DXA },
              borders: borders('E2E8F0'),
              shading: { fill: LIGHT, type: ShadingType.CLEAR },
              margins: { top: 120, bottom: 120, left: 180, right: 180 },
              children: [
                new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Destinatário', font: 'Arial', size: 18, color: MUTED })] }),
                new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: 'Consultores EPM — Savegnago', font: 'Arial', size: 22, bold: true, color: DARK })] }),
              ],
            }),
            new TableCell({
              width: { size: 200, type: WidthType.DXA },
              borders: noBorders,
              children: [new Paragraph({ children: [] })],
            }),
          ],
        })],
      }),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 1. VISÃO GERAL ────────────────────────────────────────────────────
      h('1. Visão Geral do Projeto', HeadingLevel.HEADING_1),
      p('O EPM Copilot é uma solução de inteligência analítica construída sobre o Oracle EPBCS (Enterprise Performance Management Cloud Service) do Grupo Savegnago. Ela combina um dashboard React interativo com um chatbot agêntico alimentado por Claude AI e integrado via protocolo MCP ao sistema de planejamento Oracle.'),
      space(),

      h('1.1  O Grupo Savegnago', HeadingLevel.HEADING_2),
      p('Rede de supermercados sediada no interior do estado de São Paulo, com presença em múltiplas cidades da região de Ribeirão Preto e adjacentes. O planejamento financeiro e de vendas é gerido pela plataforma Oracle EPM Cloud.'),
      space(80),

      dataTable(
        ['Indicador', 'Valor'],
        [
          ['Filiais ativas com dados FY26', '85'],
          ['Total Venda FY26 (acumulado)', 'R$ 626,9 M'],
          ['Atingimento vs Orçado', '95,3%'],
          ['Margem Real', '21,3%'],
          ['Plano Oracle principal', 'VendaDia'],
        ],
        [5200, 4160],
      ),

      space(200),
      h('1.2  Arquitetura do Sistema', HeadingLevel.HEADING_2),
      p('O sistema é composto por três camadas principais que se comunicam em tempo real:'),
      space(80),

      dataTable(
        ['Camada', 'Tecnologia', 'Função'],
        [
          ['Frontend', 'React 19 + Vite 7 + D3.js', 'Dashboard analítico, chatbot embutido'],
          ['Backend (Vite middleware)', 'Node.js + @anthropic-ai/sdk', 'API /api/chat, /api/assumptions, /api/generate'],
          ['MCP Server', 'Python + FastMCP 1.26 + uvicorn', 'HTTP server (porta 3001) com tools do EPBCS'],
          ['Oracle EPBCS', 'Oracle Planning REST API v3', 'Fonte de dados — plano VendaDia e Diario'],
          ['IA', 'Claude Opus 4.6 (Anthropic)', 'Raciocínio, tool-use loop, respostas em PT-BR'],
        ],
        [2400, 3400, 3560],
      ),

      space(200),
      tip('O chatbot usa um loop agêntico: Claude decide quais ferramentas MCP chamar, executa-as sequencialmente e compõe a resposta final — tudo transparente para o usuário.'),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 2. ACESSO E CONFIGURAÇÃO ──────────────────────────────────────────
      h('2. Acesso e Configuração Inicial', HeadingLevel.HEADING_1),

      h('2.1  Pré-requisitos', HeadingLevel.HEADING_2),
      bullet('Node.js v20+ (testado em v25.6.1)'),
      bullet('Python 3.11+ com virtualenv'),
      bullet('Acesso ao Oracle EPBCS (URL + usuário + senha)'),
      bullet('Chave de API Anthropic (console.anthropic.com)'),
      bullet('Ngrok (opcional, para acesso externo)'),
      space(),

      h('2.2  Variáveis de Ambiente', HeadingLevel.HEADING_2),
      p('Crie o arquivo dashboard-react/.env.local com as seguintes chaves:'),
      space(80),
      codeBlock([
        'ANTHROPIC_API_KEY=sk-ant-...',
        '',
        '# Servidor Oracle EPBCS (definir antes de iniciar o MCP)',
        'EPBCS_VENDAS_URL=https://savegnago-test-gruposavegnago.epm.sa-vinhedo-1.ocs.oraclecloud.com',
        'EPBCS_VENDAS_USER=seu_usuario',
        'EPBCS_VENDAS_PASS=sua_senha',
      ]),
      space(120),
      tip('O arquivo .env.local não é versionado pelo git. Nunca commite credenciais. Compartilhe as variáveis via gerenciador de segredos (1Password, Vault, etc.).'),

      space(200),
      h('2.3  Inicializando os Servidores', HeadingLevel.HEADING_2),
      p('Com Claude Code aberto no projeto, execute os seguintes servidores (launch.json já configurado):'),
      space(80),

      dataTable(
        ['Servidor', 'Comando interno', 'Porta', 'Observação'],
        [
          ['Dashboard React (dev)', 'node vite /dashboard-react', '5173', 'Hot-reload ativo'],
          ['MCP HTTP Server', 'python3 epbcs_vendas_mcp_http.py', '3001', 'FastMCP streamable-http'],
          ['Ngrok (opcional)', 'ngrok http 5173', 'público', 'Túnel para acesso remoto'],
        ],
        [3000, 3200, 1400, 1760],
      ),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 3. DASHBOARD ──────────────────────────────────────────────────────
      h('3. Guia do Dashboard', HeadingLevel.HEADING_1),

      h('3.1  Abas Disponíveis', HeadingLevel.HEADING_2),
      p('O dashboard possui sete abas principais, cada uma com foco analítico distinto:'),
      space(80),

      dataTable(
        ['Aba', 'Componente', 'Conteúdo Principal'],
        [
          ['Vendas Dia', 'VendasDiaDashboard', 'Acompanhamento diário — KPIs do dia, árvore de filiais, projeção mensal'],
          ['Produtos', 'ProdutosDashboard', 'Performance por produto e categoria (Perecíveis, Mercearia, Combustível)'],
          ['Vendas & KPIs', 'AcompanhamentoDiario', 'Real vs Orçado por filial, margem, atingimento FY26'],
          ['Fluxo de Caixa 90d', 'CashFlowDashboard', 'Previsão rolling com entradas, saídas, saldo mínimo'],
          ['Trade Mkt', 'TradeMktDashboard', 'Performance trade marketing por filial, setor e fornecedor'],
          ['Premissas', 'AssumptionsConfig', 'Configuração dos parâmetros do modelo de fluxo de caixa'],
          ['Ajuda', 'HelpPage', 'Documentação inline do sistema'],
        ],
        [2000, 2800, 4560],
      ),

      space(200),
      h('3.2  Estratégia de Carregamento de Dados', HeadingLevel.HEADING_2),
      p('O App.jsx usa uma estratégia Seed + Delta para minimizar transferência de dados:'),
      space(80),

      dataTable(
        ['Arquivo', 'Conteúdo', 'Quando Atualizar'],
        [
          ['data/historical_data.json', 'Registros FY24 + FY25 (seed histórico)', 'Anualmente ou sob demanda'],
          ['data/current_data.json', 'Dados do ano corrente (delta)', 'A cada execução de fetch_current_data.py'],
          ['data/vendasdia_data.json', 'Dados diários VendaDia', 'Diariamente via fetch_vendasdia_data.py'],
          ['data/cash_flow_forecast.json', 'Previsão 90 dias gerada por script Python', 'Sob demanda via Premissas ou chatbot'],
        ],
        [3200, 3600, 2560],
      ),

      space(200),
      h('3.3  Filtros Globais', HeadingLevel.HEADING_2),
      p('Os filtros da aba "Vendas & KPIs" controlam todos os gráficos e tabelas dessa visão:'),
      space(80),
      bullet('Cenário: Real/Trabalho, Orc/Oficial, Orc/Trabalho, Orc Original/Oficial'),
      bullet('Ano: FY24, FY25, FY26'),
      bullet('Filial: All BU + 85 filiais individuais'),
      bullet('Mês: Jan–Dec'),
      bullet('Categoria: Total Categoria, Perecíveis, Mercearia, Posto Combustível'),
      bullet('Indicador (KPI): seletor para detalhe nos gráficos'),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 4. EPM COPILOT CHATBOT ────────────────────────────────────────────
      h('4. EPM Copilot — Chatbot Agêntico', HeadingLevel.HEADING_1),

      h('4.1  Como Funciona', HeadingLevel.HEADING_2),
      p('O botão 🤖 no canto inferior direito abre o painel de chat. Ao enviar uma pergunta:'),
      space(80),

      new Paragraph({
        numbering: { reference: 'numbers', level: 0 },
        spacing: { after: 80 },
        children: [new TextRun({ text: 'O front-end POST /api/chat com o histórico de mensagens', font: 'Arial', size: 22, color: DARK })],
      }),
      new Paragraph({
        numbering: { reference: 'numbers', level: 0 },
        spacing: { after: 80 },
        children: [new TextRun({ text: 'O middleware Vite conecta ao MCP HTTP Server (porta 3001) e lista os tools disponíveis', font: 'Arial', size: 22, color: DARK })],
      }),
      new Paragraph({
        numbering: { reference: 'numbers', level: 0 },
        spacing: { after: 80 },
        children: [new TextRun({ text: 'Claude Opus 4.6 raciocina e decide quais tools chamar', font: 'Arial', size: 22, color: DARK })],
      }),
      new Paragraph({
        numbering: { reference: 'numbers', level: 0 },
        spacing: { after: 80 },
        children: [new TextRun({ text: 'Cada tool call executa uma requisição REST ao Oracle EPBCS (ou SQLite local de metadados)', font: 'Arial', size: 22, color: DARK })],
      }),
      new Paragraph({
        numbering: { reference: 'numbers', level: 0 },
        spacing: { after: 80 },
        children: [new TextRun({ text: 'Claude compõe a resposta final em português e retorna para o front-end', font: 'Arial', size: 22, color: DARK })],
      }),

      space(200),
      h('4.2  Ferramentas MCP Disponíveis', HeadingLevel.HEADING_2),
      p('O servidor MCP expõe mais de 30 ferramentas agrupadas por domínio:'),
      space(80),

      dataTable(
        ['Grupo', 'Ferramentas', 'Exemplos de uso'],
        [
          ['Dados (cubo)', 'vendas_get_data_grid\nvendas_export_data_slice\nvendas_get_application', 'Consultar valores reais/orçados por filial e período'],
          ['Metadados locais', 'vendas_meta_search_members\nvendas_meta_get_children\nvendas_meta_get_ancestors', 'Encontrar código de filial, hierarquia de setor'],
          ['Fluxo de Caixa', 'vendas_cash_flow_forecast\nvendas_cash_flow_generate\nvendas_cash_flow_operational_analysis', 'KPIs 90 dias, ciclo financeiro, obrigações'],
          ['Cálculo Manager', 'vendas_cm_list_rules\nvendas_cm_launch_ruleset\nvendas_cm_list_jobs', 'Listar e executar regras de cálculo'],
          ['Data Exchange', 'vendas_dx_run_integration\nvendas_dx_list_integrations\nvendas_dx_get_job_status', 'Executar e monitorar integrações AIF'],
          ['Variáveis / Jobs', 'vendas_list_substitution_variables\nvendas_get_job_status\nvendas_run_business_rule', 'Variáveis de substituição, status de jobs'],
        ],
        [2600, 3200, 3560],
      ),

      space(200),
      h('4.3  Exemplos de Perguntas', HeadingLevel.HEADING_2),
      space(80),
      tip('Dica: seja específico com filial, período e indicador para obter respostas mais precisas.'),
      space(120),
      bullet('"Qual foi o Total Venda da filial PLT0003 - Barretos em Jan/FY26?"'),
      bullet('"Liste os 5 fornecedores com maior volume de compra no setor Perecíveis."'),
      bullet('"Gere a previsão de fluxo de caixa e mostre o saldo mínimo dos próximos 90 dias."'),
      bullet('"Execute a regra de cálculo Agg_VendaDia para FY26 Cenario Real."'),
      bullet('"Quais são as filiais filhas diretas de 01 - SVG?"'),
      bullet('"Mostre o status do último job executado no Data Exchange."'),
      bullet('"Compare Real vs Orçado de Lucratividade Total por trimestre em FY26."'),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 5. DIMENSÕES E MEMBROS ────────────────────────────────────────────
      h('5. Dimensões do Cubo VendaDia', HeadingLevel.HEADING_1),
      p('O plano VendaDia possui 17 dimensões obrigatórias. Conhecê-las é essencial para construir consultas corretas.'),
      space(80),

      dataTable(
        ['Dimensão', 'Membro-raiz / Agregado', 'Observações'],
        [
          ['Conta', 'Total Venda, Qtd Venda, Lucratividade Total, Custo Bruto, Impostos…', '10 KPIs principais'],
          ['Cenario', 'Real, Orcamento', '"Real" = Real/Trabalho no cubo'],
          ['Versao', 'Oficial, Trabalho, Simulacao 1, Simulacao 2', ''],
          ['Ano', 'FY24, FY25, FY26', 'Dados carregados: FY26 (Mes = Jan)'],
          ['Periodo', 'Jan…Dec, Q1…Q4, Y-T-D', ''],
          ['Filial', 'All BU + 85 filiais', '1197 membros na hierarquia total'],
          ['Tipo de Valor', 'Valor Original, Valor Final, Total Loja…', ''],
          ['Setor', 'Total Categoria + setores', 'Perecíveis = N01_7384; Mercearia = N01_7756'],
          ['Canal', 'Total Canal + canais', ''],
          ['Comprador', 'Total Comprador + compradores', ''],
          ['Fornecedor', 'Total Fornecedor + fornecedores', ''],
          ['Negocio', 'Total Negocio + negócios', ''],
          ['Produto', 'Total Produto + produtos', ''],
          ['CGO', 'Total CGO + centros', ''],
          ['Centro de Resultado', 'Total Centro de Resultado', ''],
          ['Dia', 'All Dia, 1…31', 'All Dia agrega todos os dias'],
          ['Modalidade', 'Total Modalidade + modalidades', ''],
        ],
        [2400, 4200, 2760],
      ),

      space(200),
      tip('A dimensão "Att Parte" retorna erro "Invalid dimension name" neste ambiente e nunca deve ser usada em consultas.'),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 6. FLUXO DE CAIXA ─────────────────────────────────────────────────
      h('6. Módulo de Fluxo de Caixa (90 dias)', HeadingLevel.HEADING_1),

      p('O modelo de fluxo de caixa rolling é construído sobre os dados do VendaDia e usa algoritmos preditivos WMA (Weighted Moving Average) + sazonalidade FMCG Brasil.'),
      space(),

      h('6.1  Perfil de Recebimento', HeadingLevel.HEADING_2),
      bullet('60% D0 — Pix, débito, dinheiro'),
      bullet('30% D1–D30 — Cartão de crédito (prazo médio ~18 dias)'),
      bullet('10% D31–D60 — Crédito B2B / atacado'),
      space(80),
      new Paragraph({ spacing: { after: 120 }, children: [bold('PMR efetivo: '), new TextRun({ text: 'varia conforme configuração de Premissas.', font: 'Arial', size: 22, color: DARK })] }),

      space(),
      h('6.2  Perfil de Pagamento a Fornecedores', HeadingLevel.HEADING_2),
      bullet('30% D1–D3 — Perecíveis (entrega diária)'),
      bullet('20% D7–D14 — Combustível'),
      bullet('50% D30–D45 — Mercearia (prazo padrão)'),

      space(),
      h('6.3  Obrigações Fixas Mensais', HeadingLevel.HEADING_2),
      bullet('Impostos (ICMS, PIS, COFINS): dia 10 do mês seguinte'),
      bullet('Folha — Adiantamento: dia 5 do mês (40% da folha)'),
      bullet('Folha — Fechamento: último dia do mês (60% da folha)'),
      bullet('Promoções de venda: dia 15 do mês seguinte'),
      bullet('Verba PDV: D+30 corrido'),

      space(),
      h('6.4  Atualizar a Previsão', HeadingLevel.HEADING_2),
      p('Via chatbot: pergunte "gere a previsão de fluxo de caixa" ou acesse a aba Premissas e clique em Gerar. O script generate_cash_flow_forecast.py é executado e atualiza data/cash_flow_forecast.json.'),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 7. TAREFAS COMUNS ─────────────────────────────────────────────────
      h('7. Tarefas Comuns do Consultor', HeadingLevel.HEADING_1),

      h('7.1  Atualizar Dados do Ano Corrente', HeadingLevel.HEADING_2),
      codeBlock([
        '# Buscar dados atuais do EPBCS (exige EPBCS_VENDAS_* definidos)',
        'python scripts/fetch_current_data.py',
        '',
        '# Buscar dados VendaDia (acompanhamento diário)',
        'python scripts/fetch_vendasdia_data.py',
      ]),

      space(),
      h('7.2  Carregar Dados Históricos (Primeira Vez)', HeadingLevel.HEADING_2),
      codeBlock([
        '# Seed histórico FY24 + FY25 — executar apenas uma vez',
        'python scripts/fetch_historical_data.py',
      ]),

      space(),
      h('7.3  Executar Regra de Cálculo via Chatbot', HeadingLevel.HEADING_2),
      p('No chatbot, escreva:'),
      space(80),
      codeBlock([
        '"Execute a regra Agg_VendaDia para cenário Real, ano FY26"',
      ]),
      space(80),
      p('O agente usará vendas_run_business_rule com os parâmetros corretos e retornará o job ID para acompanhamento.'),

      space(),
      h('7.4  Pesquisar Membro de Dimensão', HeadingLevel.HEADING_2),
      p('Para encontrar o código de uma filial ou produto:'),
      space(80),
      codeBlock([
        '"Pesquise a filial Sertãozinho na dimensão Filial"',
        '"Quais são os filhos de N01_7384 na dimensão Setor?"',
      ]),

      space(200),
      new Paragraph({ children: [new PageBreak()] }),

      // ── 8. TROUBLESHOOTING ────────────────────────────────────────────────
      h('8. Resolução de Problemas', HeadingLevel.HEADING_1),
      space(80),

      dataTable(
        ['Sintoma', 'Causa Provável', 'Solução'],
        [
          ['Chatbot retorna "Erro ao conectar"', 'MCP HTTP Server (porta 3001) não está rodando', 'Iniciar "EPBCS Vendas MCP Server (HTTP)" no launch.json'],
          ['"Could not resolve authentication method"', 'ANTHROPIC_API_KEY ausente ou inválida', 'Verificar dashboard-react/.env.local e reiniciar Vite'],
          ['Dashboard sem dados — mensagem de "Execute os scripts"', 'Arquivos JSON não gerados ainda', 'Executar fetch_historical_data.py e fetch_current_data.py'],
          ['Vite "vite: command not found"', 'node_modules ausente no worktree', 'Usar path absoluto do binário (já configurado no launch.json)'],
          ['"Invalid dimension name" no chatbot', 'Dimensão "Att Parte" sendo usada', 'Nunca usar Att Parte — usar as 17 dimensões válidas'],
          ['Fluxo de caixa desatualizado', 'cash_flow_forecast.json antigo', 'Aba Premissas → Gerar, ou pedir ao chatbot para gerar'],
          ['Ngrok "connection refused"', 'Vite caiu ou não está na porta 5173', 'Reiniciar "Dashboard React (dev)" e verificar porta'],
        ],
        [2800, 3200, 3360],
      ),

      space(200),

      // ── 9. CONTATOS ───────────────────────────────────────────────────────
      h('9. Referências e Contatos', HeadingLevel.HEADING_1),
      space(80),

      dataTable(
        ['Recurso', 'Localização / Contato'],
        [
          ['Repositório do projeto', 'epmcopilot-vendasdia/ (local)'],
          ['Documentação Oracle EPBCS REST API', 'docs.oracle.com/en/cloud/saas/planning-budgeting-cloud/pfpbl/'],
          ['Documentação FastMCP', 'gofastmcp.com'],
          ['Documentação MCP SDK Node.js', 'modelcontextprotocol.io'],
          ['Console Anthropic (chave API)', 'console.anthropic.com'],
          ['Aba Ajuda no dashboard', 'Acessar aba "? Ajuda" no próprio dashboard'],
        ],
        [3200, 6160],
      ),

      space(240),
      divider(),
      space(80),

      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 0 },
        children: [
          new TextRun({ text: 'Documento gerado automaticamente pelo EPM Copilot  ·  Março 2026  ·  ', font: 'Arial', size: 18, color: MUTED }),
          new TextRun({ text: 'Confidencial — Uso Interno', font: 'Arial', size: 18, color: RED, bold: true }),
        ],
      }),
    ],
  }],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync('/Users/ioannisvossos/Downloads/epmcopilot-vendasdia/EPM_Copilot_Onboarding_Consultores.docx', buf);
  console.log('OK — EPM_Copilot_Onboarding_Consultores.docx criado');
});
