import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFile } from 'child_process'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import Anthropic from '@anthropic-ai/sdk'
import { Client } from '@modelcontextprotocol/sdk/client'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT        = resolve(__dirname, '..')
const CONFIG_FILE = resolve(ROOT, 'config', 'assumptions.json')
const SCRIPT      = resolve(ROOT, 'scripts', 'generate_cash_flow_forecast.py')

// Load .env.local into process.env (Vite only exposes these to client-side)
try {
  const envLocal = resolve(__dirname, '.env.local')
  if (existsSync(envLocal)) {
    readFileSync(envLocal, 'utf8').split('\n').forEach(line => {
      const eq = line.indexOf('=')
      if (eq > 0) {
        const key = line.slice(0, eq).trim()
        const val = line.slice(eq + 1).trim()
        if (key && !process.env[key]) process.env[key] = val
      }
    })
  }
} catch {}

function readBody(req) {
  return new Promise((ok, fail) => {
    let s = ''
    req.on('data', c => s += c)
    req.on('end', () => ok(s))
    req.on('error', fail)
  })
}

// ── MCP + Claude chat ────────────────────────────────────────────────────────

const MCP_URL = 'http://127.0.0.1:3001/mcp'
let _mcpClient = null

async function getMcpClient() {
  if (_mcpClient) return _mcpClient
  try {
    const transport = new StreamableHTTPClientTransport(new URL(MCP_URL))
    const client = new Client({ name: 'dashboard-chat', version: '1.0.0' })
    await client.connect(transport)
    _mcpClient = client
    return client
  } catch {
    return null   // MCP unavailable — Claude still responds without tools
  }
}

const SYSTEM_PROMPT = `Você é o EPM Copilot, assistente especializado em dados de vendas e planejamento financeiro do Grupo Savegnago — rede de supermercados do interior de SP.

Você tem acesso a ferramentas MCP do Oracle EPBCS (aplicação Vendas) para:
- Consultar dados de vendas, dimensões e membros hierárquicos
- Verificar fluxo de caixa rolling de 90 dias
- Listar e executar regras de cálculo e integrações de dados
- Exportar slices de dados do cubo VendaDia
- Criar arquivos Excel (.xlsx) e CSV para download via export_create_file

Quando o usuário pedir para exportar, baixar ou gerar planilha/Excel/CSV: use vendas_export_data_slice (ou outra ferramenta) para obter os dados e, em seguida, export_create_file para gerar o arquivo. O link retornado permite ao usuário baixar o arquivo.

Sempre responda em português brasileiro. Seja objetivo e use formatação markdown quando útil.`

function writeStreamLine(res, obj) {
  res.write(JSON.stringify(obj) + '\n')
}

const MAX_TOOL_RESULT_CHARS = 25_000
const MAX_MESSAGES_IN_CONTEXT = 30

function truncateToolResult(text) {
  if (typeof text !== 'string') return String(text)
  if (text.length <= MAX_TOOL_RESULT_CHARS) return text
  return text.slice(0, MAX_TOOL_RESULT_CHARS) +
    `\n\n[... truncado — ${text.length.toLocaleString()} caracteres no total]`
}

function trimMessages(msgs) {
  if (!Array.isArray(msgs) || msgs.length <= MAX_MESSAGES_IN_CONTEXT) return msgs
  return msgs.slice(-MAX_MESSAGES_IN_CONTEXT)
}

async function handleChat(req, res) {
  const raw = await readBody(req)
  const { messages: rawMessages, stream: wantStream } = JSON.parse(raw)
  const messages = trimMessages(rawMessages)

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const mcp = await getMcpClient()

  let tools = []
  if (mcp) {
    try {
      const result = await mcp.listTools()
      tools = result.tools.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.inputSchema,
      }))
    } catch { /* continue without tools */ }
  }

  const apiParams = {
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages,
  }
  if (tools.length) apiParams.tools = tools

  if (wantStream) {
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    })
  }

  try {
    let response = await anthropic.messages.create(apiParams)
    let convMessages = [...messages]

    while (response.stop_reason === 'tool_use' && mcp) {
      const assistantContent = response.content
      convMessages.push({ role: 'assistant', content: assistantContent })

      const toolResults = []
      for (const block of assistantContent) {
        if (block.type !== 'tool_use') continue
        if (wantStream) writeStreamLine(res, { type: 'tool', name: block.name })
        let content
        try {
          const r = await mcp.callTool({ name: block.name, arguments: block.input })
          content = truncateToolResult(
            r.content.map(c => c.text ?? JSON.stringify(c)).join('\n')
          )
        } catch (e) {
          content = `Erro: ${e.message}`
        }
        if (wantStream) writeStreamLine(res, { type: 'tool_done', name: block.name })
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content })
      }

      convMessages.push({ role: 'user', content: toolResults })
      response = await anthropic.messages.create({ ...apiParams, messages: convMessages })
    }

    const reply = response.content.find(b => b.type === 'text')?.text ?? ''
    if (wantStream) {
      writeStreamLine(res, { type: 'reply', content: reply })
      writeStreamLine(res, { type: 'done' })
      res.end()
    } else {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ reply }))
    }
  } catch (e) {
    if (wantStream) {
      writeStreamLine(res, { type: 'error', message: e.message })
      res.end()
    } else {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: e.message }))
    }
  }
}

// ────────────────────────────────────────────────────────────────────────────

function apiPlugin() {
  return {
    name: 'cash-flow-api',
    configureServer(server) {

      // GET /api/mcp-status  — check MCP connection
      server.middlewares.use('/api/mcp-status', async (req, res, next) => {
        if (req.method !== 'GET') return next()
        res.setHeader('Content-Type', 'application/json')
        try {
          const mcp = await getMcpClient()
          let toolCount = 0
          if (mcp) {
            try {
              const result = await mcp.listTools()
              toolCount = result.tools?.length ?? 0
            } catch { /* ignore */ }
          }
          res.end(JSON.stringify({ connected: !!mcp, toolCount }))
        } catch (e) {
          res.end(JSON.stringify({ connected: false, toolCount: 0 }))
        }
      })

      // GET /api/assumptions  — return current config
      server.middlewares.use('/api/assumptions', (req, res, next) => {
        if (req.method !== 'GET') return next()
        res.setHeader('Content-Type', 'application/json')
        try {
          res.end(existsSync(CONFIG_FILE) ? readFileSync(CONFIG_FILE, 'utf8') : '{}')
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: e.message }))
        }
      })

      // POST /api/chat  — Claude + MCP tools
      server.middlewares.use('/api/chat', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        res.setHeader('Content-Type', 'application/json')
        try {
          await handleChat(req, res)
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: e.message }))
        }
      })

      // POST /api/generate  — save assumptions + run python script
      server.middlewares.use('/api/generate', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const body = await readBody(req)
          const assumptions = JSON.parse(body)
          mkdirSync(resolve(ROOT, 'config'), { recursive: true })
          writeFileSync(CONFIG_FILE, JSON.stringify(assumptions, null, 2))
          const ob = String(assumptions.opening_balance ?? 0)
          execFile(
            'python3',
            [SCRIPT, '--opening-balance', ob],
            { env: { ...process.env, ASSUMPTIONS_FILE: CONFIG_FILE }, timeout: 60000 },
            (err, stdout, stderr) => {
              res.setHeader('Content-Type', 'application/json')
              if (err) {
                res.statusCode = 500
                res.end(JSON.stringify({ ok: false, error: stderr || err.message, stdout }))
              } else {
                res.end(JSON.stringify({ ok: true, stdout, stderr }))
              }
            }
          )
        } catch (e) {
          res.statusCode = 400
          res.end(JSON.stringify({ ok: false, error: e.message }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
  server: {
    allowedHosts: true,
  },
})
