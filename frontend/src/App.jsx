import UsageBanner from './components/UsageBanner'
import { useState, useCallback, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import ChatPanel from './components/ChatPanel'
import { uploadPDFs, streamQuery, resetSession } from './api'
import { BookOpen, Sun, Moon } from 'lucide-react'
import { t } from './theme'

let sessionCounter = 0
function makeSession(name, files) {
  return { localId: ++sessionCounter, serverSessionId: null, name, files, messages: [], createdAt: new Date() }
}

export default function App() {
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [dark, setDark] = useState(false)

  const c = t(dark)
  const activeSession = sessions.find(s => s.localId === activeId) || null

  useEffect(() => {
    document.body.className = dark ? 'dark' : 'light'
  }, [dark])

  const handleUpload = async (newFiles) => {
    setUploading(true)
    const sessionName = newFiles.length === 1
      ? newFiles[0].name.replace('.pdf', '')
      : `${newFiles[0].name.replace('.pdf', '')} +${newFiles.length - 1}`
    const pendingFiles = newFiles.map(f => ({ name: f.name, status: 'indexing', pages: null, chunks: null }))
    const tempSession = makeSession(sessionName, pendingFiles)
    setSessions(prev => [...prev, tempSession])
    setActiveId(tempSession.localId)
    try {
      const result = await uploadPDFs(newFiles)
      const resultMap = Object.fromEntries(result.files.map(f => [f.name, f]))
      setSessions(prev => prev.map(s =>
        s.localId === tempSession.localId
          ? { ...s, serverSessionId: result.session_id, files: s.files.map(f => resultMap[f.name] ? { ...f, ...resultMap[f.name], status: 'ready' } : f) }
          : s
      ))
    } catch {
      setSessions(prev => prev.map(s =>
        s.localId === tempSession.localId
          ? { ...s, files: s.files.map(f => ({ ...f, status: 'error' })) }
          : s
      ))
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteSession = async (localId) => {
    const session = sessions.find(s => s.localId === localId)
    if (session?.serverSessionId) await resetSession(session.serverSessionId)
    const remaining = sessions.filter(s => s.localId !== localId)
    setSessions(remaining)
    if (activeId === localId) setActiveId(remaining.length > 0 ? remaining[remaining.length - 1].localId : null)
  }

  const handleRenameSession = (localId, newName) => {
    setSessions(prev => prev.map(s => s.localId === localId ? { ...s, name: newName } : s))
  }

  const handleMessagesChange = useCallback((localId, updater) => {
    setSessions(prev => prev.map(s => s.localId === localId ? { ...s, messages: updater(s.messages) } : s))
  }, [])

  const handleQuery = useCallback(async (params) => {
    if (!activeSession?.serverSessionId) return
    await streamQuery({ sessionId: activeSession.serverSessionId, ...params })
  }, [activeSession])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: c.bg, transition: 'background 0.2s' }}>
      <Sidebar
        sessions={sessions} activeId={activeId} uploading={uploading}
        collapsed={sidebarCollapsed} dark={dark}
        onToggleCollapse={() => setSidebarCollapsed(v => !v)}
        onSelectSession={setActiveId} onUpload={handleUpload}
        onDeleteSession={handleDeleteSession} onRenameSession={handleRenameSession}
      />
      <main style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderBottom: `1px solid ${c.borderSoft}`, background: c.surface, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 28, height: 28, background: c.accent, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={14} color="white" />
            </div>
            <span style={{ fontWeight: 600, fontSize: 14, color: c.textPrimary }}>PDF Q&A</span>
          </div>
          {activeSession && (
            <>
              <div style={{ width: 1, height: 14, background: c.border }} />
              <span style={{ fontSize: 12, color: c.textSecondary, fontWeight: 500 }}>{activeSession.name}</span>
              <span style={{ fontSize: 12, color: c.textMuted }}>· {activeSession.files.filter(f => f.status === 'ready').length} doc{activeSession.files.filter(f => f.status === 'ready').length !== 1 ? 's' : ''}</span>
            </>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 500, padding: '3px 10px', borderRadius: 99, background: dark ? '#0a2a2a' : '#e0f5f5', color: c.accent, border: `1px solid ${c.border}` }}>Gemini</span>
            <button
              onClick={() => setDark(v => !v)}
              style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${c.border}`, background: c.input, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              {dark ? <Sun size={14} color={c.tan} /> : <Moon size={14} color={c.accentDark} />}
            </button>
          </div>
        </header>

        <UsageBanner dark={dark} />
        <div style={{ flex: 1, minHeight: 0 }}>
          <ChatPanel
            key={activeSession?.localId ?? 'empty'}
            session={activeSession} dark={dark}
            onQuery={handleQuery} onMessagesChange={handleMessagesChange}
          />
        </div>
      </main>
    </div>
  )
}