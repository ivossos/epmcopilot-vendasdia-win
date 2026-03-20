import { useState, useRef, useEffect } from 'react'
import { saveConversation } from './chatStorage'

const WELCOME = 'Olá! Sou o EPM Copilot. Posso consultar dados de vendas, dimensões, fluxo de caixa e jobs do Oracle EPBCS. Como posso ajudar?'

async function fetchMcpStatus() {
  try {
    const res = await fetch('/api/mcp-status')
    const data = await res.json()
    return { connected: !!data.connected, toolCount: data.toolCount ?? 0 }
  } catch {
    return { connected: false, toolCount: 0 }
  }
}

function renderText(text) {
  // Simple markdown: **bold**, `code`, [links](url), newlines
  return text
    .split('\n')
    .map((line, i) => {
      const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/)
      return (
        <span key={i}>
          {parts.map((p, j) => {
            if (p.startsWith('**') && p.endsWith('**'))
              return <strong key={j}>{p.slice(2, -2)}</strong>
            if (p.startsWith('`') && p.endsWith('`'))
              return <code key={j} style={{ background: '#e2e8f0', borderRadius: 3, padding: '0 3px', fontSize: '0.82em' }}>{p.slice(1, -1)}</code>
            const linkMatch = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
            if (linkMatch)
              return <a key={j} href={linkMatch[2]} target="_blank" rel="noopener noreferrer" style={{ color: '#c41e3a', textDecoration: 'underline' }}>{linkMatch[1]}</a>
            return p
          })}
          {i < text.split('\n').length - 1 && <br />}
        </span>
      )
    })
}

export default function ChatBot() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME }])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [toolActivity, setToolActivity] = useState(null)
  const [mcpStatus, setMcpStatus] = useState({ connected: false, toolCount: 0 })
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const conversationIdRef = useRef(null)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
      fetchMcpStatus().then(setMcpStatus)
      const interval = setInterval(() => fetchMcpStatus().then(setMcpStatus), 10000)
      return () => clearInterval(interval)
    }
  }, [open])

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  // Persist conversation when we have user messages
  useEffect(() => {
    const userCount = messages.filter(m => m.role === 'user').length
    if (userCount < 1) return
    const id = conversationIdRef.current || (conversationIdRef.current = Date.now())
    saveConversation({ id, messages, createdAt: id })
  }, [messages])

  async function send() {
    const text = input.trim()
    if (!text || loading) return
    const userMsg = { role: 'user', content: text }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)
    setToolActivity(null)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages, stream: true }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || `HTTP ${res.status}`)
      }
      const contentType = res.headers.get('Content-Type') || ''
      if (contentType.includes('json') && !contentType.includes('ndjson')) {
        const data = await res.json()
        setMessages(m => [...m, { role: 'assistant', content: data.reply || data.error || 'Erro desconhecido.' }])
        return
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let reply = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const ev = JSON.parse(line)
            if (ev.type === 'tool') setToolActivity(ev.name)
            else if (ev.type === 'tool_done') setToolActivity(null)
            else if (ev.type === 'reply') reply = ev.content || ''
            else if (ev.type === 'error') throw new Error(ev.message)
          } catch (e) {
            if (e instanceof SyntaxError) continue
            throw e
          }
        }
      }
      setMessages(m => [...m, { role: 'assistant', content: reply || 'Sem resposta.' }])
    } catch (e) {
      setMessages(m => [...m, { role: 'assistant', content: e.message || 'Erro ao conectar com o servidor.' }])
    } finally {
      setLoading(false)
      setToolActivity(null)
    }
  }

  return (
    <>
      {/* Floating toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        title={open ? 'Fechar chat' : 'EPM Copilot'}
        style={{
          position: 'fixed', bottom: '1.75rem', right: '1.75rem',
          width: 52, height: 52, borderRadius: '50%',
          background: 'linear-gradient(135deg, #c41e3a, #9e1830)',
          border: 'none', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 18px rgba(196,30,58,0.45)',
          zIndex: 10000, color: '#fff', fontSize: 22,
          transition: 'transform 0.15s, box-shadow 0.15s',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)' }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
      >
        {open ? '✕' : '🤖'}
      </button>

      {/* Chat panel */}
      {open && (
        <div style={{
          position: 'fixed', bottom: '5.25rem', right: '1.75rem',
          width: 390, maxHeight: 560,
          background: '#fff', borderRadius: 18,
          boxShadow: '0 12px 50px rgba(0,0,0,0.16)',
          display: 'flex', flexDirection: 'column',
          zIndex: 9999, overflow: 'hidden',
          border: '1px solid #e2e8f0',
          animation: 'chatSlideUp 0.18s ease-out',
        }}>
          {/* Header */}
          <div style={{
            background: 'linear-gradient(135deg, #c41e3a 0%, #9e1830 100%)',
            padding: '0.85rem 1.1rem',
            color: '#fff',
            display: 'flex', alignItems: 'center', gap: '0.55rem',
          }}>
            <span style={{ fontSize: 18 }}>🤖</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', letterSpacing: '-0.01em' }}>EPM Copilot</div>
              <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: 1 }}>Oracle EPBCS · Vendas</div>
            </div>
            {messages.filter(m => m.role === 'user').length > 0 && (
              <button
                type="button"
                onClick={() => { conversationIdRef.current = null; setMessages([{ role: 'assistant', content: WELCOME }]) }}
                title="Nova conversa"
                style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 8, padding: '0.35rem 0.6rem', color: '#fff', fontSize: '0.75rem', cursor: 'pointer' }}
              >
                Nova conversa
              </button>
            )}
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: mcpStatus.connected ? '#4ade80' : '#94a3b8',
              boxShadow: mcpStatus.connected ? '0 0 6px #4ade80' : 'none',
            }} title={mcpStatus.connected ? `MCP conectado (${mcpStatus.toolCount} ferramentas)` : 'MCP desconectado'} />
          </div>

          {/* Messages */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: '0.9rem 0.9rem 0.5rem',
            display: 'flex', flexDirection: 'column', gap: '0.6rem',
          }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '83%',
                  padding: '0.55rem 0.85rem',
                  borderRadius: m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: m.role === 'user' ? '#c41e3a' : '#f1f5f9',
                  color: m.role === 'user' ? '#fff' : '#1e293b',
                  fontSize: '0.855rem',
                  lineHeight: 1.55,
                }}>
                  {renderText(m.content)}
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '0.4rem 0.5rem' }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{
                      width: 7, height: 7, borderRadius: '50%', background: '#c41e3a',
                      animation: `chatBounce 1.1s ${i * 0.18}s infinite ease-in-out`,
                    }} />
                  ))}
                </div>
                {toolActivity && (
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    🔧 {toolActivity.replace(/_/g, ' ')}
                  </div>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input row */}
          <div style={{
            padding: '0.65rem 0.75rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex', gap: '0.5rem', alignItems: 'center',
          }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}
              placeholder="Pergunte sobre vendas, dimensões, fluxo de caixa…"
              disabled={loading}
              style={{
                flex: 1, padding: '0.55rem 0.85rem',
                borderRadius: 22, border: '1.5px solid #e2e8f0',
                outline: 'none', fontSize: '0.845rem',
                background: loading ? '#f8fafc' : '#fff',
                transition: 'border-color 0.15s',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = '#c41e3a' }}
              onBlur={e => { e.currentTarget.style.borderColor = '#e2e8f0' }}
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              style={{
                width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                background: '#c41e3a', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', fontSize: 14,
                opacity: (!input.trim() || loading) ? 0.45 : 1,
                transition: 'opacity 0.15s',
              }}
            >
              ➤
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes chatBounce {
          0%, 80%, 100% { transform: scale(0.4); opacity: 0.5; }
          40% { transform: scale(1); opacity: 1; }
        }
        @keyframes chatSlideUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  )
}
