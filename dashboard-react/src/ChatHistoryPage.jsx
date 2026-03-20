import { useState, useEffect } from 'react'
import { getConversations, deleteConversation } from './chatStorage'

function formatDate(ts) {
  const d = new Date(ts)
  const now = new Date()
  const diff = now - d
  if (diff < 86400000) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (diff < 604800000) return d.toLocaleDateString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })
}

function preview(messages) {
  const user = messages.find(m => m.role === 'user')
  if (!user) return 'Nova conversa'
  const text = String(user.content || '').slice(0, 60)
  return text + (text.length >= 60 ? '…' : '')
}

export default function ChatHistoryPage() {
  const [conversations, setConversations] = useState([])
  const [expanded, setExpanded] = useState(null)

  useEffect(() => {
    setConversations(getConversations())
  }, [])

  const handleDelete = (e, id) => {
    e.stopPropagation()
    deleteConversation(id)
    setConversations(getConversations())
    if (expanded === id) setExpanded(null)
  }

  const handleRefresh = () => setConversations(getConversations())

  return (
    <>
      {conversations.length === 0 ? (
        <div className="chat-history-empty">
          <div className="chat-history-top">
            <h2>Histórico de conversas</h2>
            <button type="button" className="chat-history-refresh" onClick={handleRefresh} title="Atualizar">
              ↻ Atualizar
            </button>
          </div>
          <p>Nenhuma conversa salva ainda. Use o botão 🤖 no canto inferior direito para conversar com o EPM Copilot — as conversas serão salvas aqui automaticamente.</p>
        </div>
      ) : (
    <div className="chat-history-page">
      <div className="chat-history-top">
        <div>
          <h2>Histórico de conversas</h2>
          <p className="chat-history-desc">Clique em uma conversa para ver o conteúdo completo.</p>
        </div>
        <button type="button" className="chat-history-refresh" onClick={handleRefresh} title="Atualizar">
          ↻ Atualizar
        </button>
      </div>
      <ul className="chat-history-list">
        {conversations.map(c => (
          <li key={c.id} className="chat-history-item">
            <div
              className="chat-history-header"
              onClick={() => setExpanded(expanded === c.id ? null : c.id)}
            >
              <span className="chat-history-preview">{preview(c.messages)}</span>
              <span className="chat-history-date">{formatDate(c.updatedAt || c.createdAt)}</span>
              <button
                type="button"
                className="chat-history-delete"
                onClick={e => handleDelete(e, c.id)}
                title="Excluir"
              >
                ✕
              </button>
            </div>
            {expanded === c.id && (
              <div className="chat-history-body">
                {(c.messages || []).map((m, i) => (
                  <div key={i} className={`chat-history-msg chat-history-msg-${m.role}`}>
                    <span className="chat-history-role">{m.role === 'user' ? 'Você' : 'EPM Copilot'}</span>
                    <div className="chat-history-content">{String(m.content || '')}</div>
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
      )}
      <style>{`
        .chat-history-page { padding: 1rem 1.5rem; max-width: 900px; margin: 0 auto; }
        .chat-history-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 0.5rem; }
        .chat-history-empty .chat-history-top { justify-content: center; gap: 1rem; margin-bottom: 0.75rem; }
        .chat-history-refresh { padding: 0.4rem 0.85rem; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; color: #64748b; font-size: 0.85rem; cursor: pointer; display: flex; align-items: center; gap: 0.35rem; flex-shrink: 0; }
        .chat-history-refresh:hover { background: #f8fafc; border-color: #c41e3a; color: #c41e3a; }
        .chat-history-page h2 { font-size: 1.35rem; color: #1e293b; margin-bottom: 0.35rem; }
        .chat-history-desc { font-size: 0.85rem; color: #64748b; margin-bottom: 1.25rem; }
        .chat-history-empty { padding: 2rem; text-align: center; max-width: 500px; margin: 2rem auto; }
        .chat-history-empty h2 { font-size: 1.25rem; color: #1e293b; margin-bottom: 0.75rem; }
        .chat-history-empty p { color: #64748b; line-height: 1.6; font-size: 0.9rem; }
        .chat-history-list { list-style: none; padding: 0; margin: 0; }
        .chat-history-item { margin-bottom: 0.5rem; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; background: #fff; }
        .chat-history-header { display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; cursor: pointer; transition: background 0.15s; }
        .chat-history-header:hover { background: #f8fafc; }
        .chat-history-preview { flex: 1; font-size: 0.9rem; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .chat-history-date { font-size: 0.78rem; color: #94a3b8; flex-shrink: 0; }
        .chat-history-delete { width: 28px; height: 28px; border: none; background: transparent; color: #94a3b8; cursor: pointer; border-radius: 6px; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .chat-history-delete:hover { background: #fee2e2; color: #dc2626; }
        .chat-history-body { padding: 0 1rem 1rem; border-top: 1px solid #e2e8f0; max-height: 400px; overflow-y: auto; }
        .chat-history-msg { margin-top: 0.85rem; }
        .chat-history-msg-user .chat-history-content { background: #c41e3a; color: #fff; }
        .chat-history-msg-assistant .chat-history-content { background: #f1f5f9; color: #1e293b; }
        .chat-history-role { font-size: 0.7rem; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.25rem; display: block; }
        .chat-history-content { padding: 0.6rem 0.85rem; border-radius: 10px; font-size: 0.88rem; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
      `}</style>
    </>
  )
}
