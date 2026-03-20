const STORAGE_KEY = 'epmcopilot_conversations'

export function getConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function saveConversation({ id, createdAt, messages }) {
  const list = getConversations()
  const idx = list.findIndex(c => c.id === id)
  const entry = { id, createdAt: createdAt || Date.now(), updatedAt: Date.now(), messages }
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...entry }
  } else {
    list.unshift(entry)
  }
  // Keep last 100 conversations
  const trimmed = list.slice(0, 100)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
}

export function deleteConversation(id) {
  const list = getConversations().filter(c => c.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}
