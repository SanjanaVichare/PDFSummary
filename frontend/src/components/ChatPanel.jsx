import { useState, useRef, useEffect, useCallback } from 'react'
import { Send, Sparkles, FileQuestion, FolderOpen } from 'lucide-react'
import MessageBubble from './MessageBubble'
import { t } from '../theme'

const EXAMPLE_QUESTIONS = [
  'What is the main topic of this document?',
  'Summarize the key findings.',
  'What conclusions does the author draw?',
]

export default function ChatPanel({ session, dark, onQuery, onMessagesChange }) {
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef(null)
  const c = t(dark)

  const messages = session?.messages || []
  const hasFiles = session?.files?.some(f => f.status === 'ready') || false

  const setMessages = useCallback((updater) => {
    if (!session) return
    onMessagesChange(session.localId, updater)
  }, [session, onMessagesChange])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const history = messages.filter(m => !m.typing).map(m => ({ role: m.role, content: m.content }))

  const send = async (question) => {
    if (!question.trim() || streaming || !session) return
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: question }, { role: 'assistant', typing: true, id: 'typing' }])
    setStreaming(true)
    let aiMsg = { role: 'assistant', content: '', sources: [] }

    await onQuery({
      question, history,
      onSources: (sources) => { aiMsg.sources = sources; setMessages(prev => prev.map(m => m.id === 'typing' ? { ...aiMsg } : m)) },
      onToken: (text) => { aiMsg.content += text; setMessages(prev => prev.map(m => m.id === 'typing' || (m.role === 'assistant' && m === prev[prev.length - 1]) ? { ...aiMsg } : m)) },
      onDone: () => { setMessages(prev => prev.filter(m => m.id !== 'typing')); setStreaming(false) },
      onError: (err) => { setMessages(prev => [...prev.filter(m => m.id !== 'typing'), { role: 'assistant', content: `⚠️ ${err}`, sources: [] }]); setStreaming(false) },
    })
  }

  if (!session) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 14, textAlign: 'center', padding: 32, background: c.bg }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: dark ? '#0a2a2a' : '#e0f5f5', border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FolderOpen size={24} color={c.textMuted} />
        </div>
        <div>
          <p style={{ fontSize: 15, fontWeight: 600, color: c.textPrimary, marginBottom: 4 }}>No session selected</p>
          <p style={{ fontSize: 13, color: c.textMuted, maxWidth: 260 }}>Upload a PDF to create a new session, or select one from the sidebar.</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, background: c.surface, transition: 'background 0.2s' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {messages.length === 0 && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: dark ? '#0a2a2a' : '#e0f5f5', border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={22} color={c.accent} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 16, fontWeight: 600, color: c.textPrimary, marginBottom: 4 }}>{session.name}</p>
                <p style={{ fontSize: 13, color: c.textMuted, maxWidth: 300 }}>
                  {hasFiles ? 'Documents ready. Ask anything about their content.' : 'Documents are still processing…'}
                </p>
              </div>
            </div>
            {hasFiles && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 380 }}>
                {EXAMPLE_QUESTIONS.map((q, i) => (
                  <button key={i} onClick={() => send(q)} disabled={streaming}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, border: `1px solid ${c.border}`, background: 'transparent', cursor: 'pointer', fontSize: 13, color: c.textSecondary, textAlign: 'left', transition: 'all 0.15s' }}
                    onMouseEnter={e => { e.currentTarget.style.background = dark ? '#0a2a2a' : '#e0f5f5'; e.currentTarget.style.color = c.textPrimary }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = c.textSecondary }}
                  >
                    <FileQuestion size={14} color={c.accent} style={{ flexShrink: 0 }} />
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages.map((msg, i) => <MessageBubble key={msg.id || i} message={msg} dark={dark} />)}
        <div ref={bottomRef} />
      </div>

      <div style={{ padding: '12px 16px', borderTop: `1px solid ${c.borderSoft}` }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '10px 14px', borderRadius: 12, border: `1px solid ${!hasFiles || streaming ? c.borderSoft : c.border}`, background: c.input, transition: 'border-color 0.15s' }}>
          <textarea
            rows={1} value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
            disabled={!hasFiles || streaming}
            placeholder={!hasFiles ? 'Waiting for documents…' : streaming ? 'Waiting for response…' : 'Ask a question about your documents…'}
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: 13, color: c.textPrimary, fontFamily: 'Inter, sans-serif', lineHeight: 1.5, maxHeight: 120, overflow: 'auto', minHeight: 20 }}
          />
          <button onClick={() => send(input)} disabled={!input.trim() || !hasFiles || streaming}
            style={{ width: 32, height: 32, borderRadius: 8, background: c.accentMid, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, opacity: (!input.trim() || !hasFiles || streaming) ? 0.35 : 1, transition: 'opacity 0.15s' }}>
            <Send size={14} color="white" />
          </button>
        </div>
        <p style={{ fontSize: 11, color: c.textMuted, textAlign: 'center', marginTop: 8 }}>Shift + Enter for new line · Enter to send</p>
      </div>
    </div>
  )
}