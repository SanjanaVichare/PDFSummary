import { useRef, useState } from 'react'
import { FileText, Upload, Trash2, ChevronLeft, ChevronRight, Loader2, CheckCircle, AlertCircle, Pencil, Check, X, MessageSquare } from 'lucide-react'
import { t } from '../theme'

function StatusPill({ status, dark }) {
    const base = { display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 500, padding: '2px 7px', borderRadius: 99 }
    if (status === 'indexing') return <span style={{ ...base, background: dark ? '#2a2000' : '#fffbeb', color: '#d97706' }}><Loader2 size={8} className="animate-spin" />Indexing</span>
    if (status === 'ready') return <span style={{ ...base, background: dark ? '#002a1a' : '#ecfdf5', color: '#059669' }}><CheckCircle size={8} />Ready</span>
    if (status === 'error') return <span style={{ ...base, background: dark ? '#2a0a0a' : '#fef2f2', color: '#dc2626' }}><AlertCircle size={8} />Error</span>
    return null
}

function SessionItem({ session, active, onSelect, onDelete, onRename, dark }) {
    const [editing, setEditing] = useState(false)
    const [editName, setEditName] = useState(session.name)
    const inputRef = useRef(null)
    const c = t(dark)

    const startEdit = (e) => { e.stopPropagation(); setEditName(session.name); setEditing(true); setTimeout(() => inputRef.current?.focus(), 50) }
    const confirmEdit = (e) => { e?.stopPropagation(); if (editName.trim()) onRename(session.localId, editName.trim()); setEditing(false) }
    const cancelEdit = (e) => { e?.stopPropagation(); setEditing(false) }

    return (
        <div
            onClick={() => onSelect(session.localId)}
            className="group"
            style={{
                display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px',
                margin: '0 6px', borderRadius: 10, cursor: 'pointer', transition: 'background 0.15s',
                background: active ? c.surface : 'transparent',
                border: active ? `1px solid ${c.border}` : '1px solid transparent',
            }}
            onMouseEnter={e => { if (!active) e.currentTarget.style.background = dark ? '#0f2525' : '#e0f4f4' }}
            onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent' }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <div style={{ width: 24, height: 24, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: active ? (dark ? '#0a2a2a' : '#e0f5f5') : (dark ? '#162828' : '#f0fafa') }}>
                    <MessageSquare size={12} color={active ? c.accent : c.textMuted} />
                </div>

                {editing ? (
                    <input ref={inputRef} value={editName}
                        onChange={e => setEditName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') cancelEdit() }}
                        onClick={e => e.stopPropagation()}
                        style={{ flex: 1, fontSize: 12, padding: '2px 6px', borderRadius: 5, outline: 'none', minWidth: 0, background: c.input, color: c.textPrimary, border: `1px solid ${c.accent}` }}
                    />
                ) : (
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 500, color: active ? c.textPrimary : c.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {session.name}
                    </span>
                )}

                {editing ? (
                    <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                        <button onClick={confirmEdit} style={{ padding: 2, border: 'none', background: 'none', cursor: 'pointer', color: '#059669' }}><Check size={11} /></button>
                        <button onClick={cancelEdit} style={{ padding: 2, border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626' }}><X size={11} /></button>
                    </div>
                ) : (
                    <div className="hidden group-hover:flex" style={{ gap: 2, flexShrink: 0 }}>
                        <button onClick={startEdit} style={{ padding: 3, border: 'none', background: 'none', cursor: 'pointer', color: c.textMuted, borderRadius: 4 }}><Pencil size={10} /></button>
                        <button onClick={e => { e.stopPropagation(); onDelete(session.localId) }} style={{ padding: 3, border: 'none', background: 'none', cursor: 'pointer', color: c.textMuted, borderRadius: 4 }}><Trash2 size={10} /></button>
                    </div>
                )}
            </div>

            <div style={{ marginLeft: 32, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {session.files.map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <FileText size={9} color={c.textMuted} style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: 11, color: c.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{f.name}</span>
                        <StatusPill status={f.status} dark={dark} />
                    </div>
                ))}
            </div>
        </div>
    )
}

export default function Sidebar({ sessions, activeId, uploading, collapsed, dark, onToggleCollapse, onSelectSession, onUpload, onDeleteSession, onRenameSession }) {
    const inputRef = useRef(null)
    const [dragging, setDragging] = useState(false)
    const c = t(dark)

    const handleFiles = (fileList) => {
        const pdfs = Array.from(fileList).filter(f => f.name.endsWith('.pdf'))
        if (pdfs.length) onUpload(pdfs)
    }
    const handleDrop = (e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }

    if (collapsed) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 16, width: 44, flexShrink: 0, background: c.sidebar, borderRight: `1px solid ${c.border}` }}>
                <button onClick={onToggleCollapse} style={{ padding: 6, border: 'none', background: 'none', cursor: 'pointer', color: c.textMuted, borderRadius: 6 }}>
                    <ChevronRight size={16} />
                </button>
            </div>
        )
    }

    return (
        <aside style={{ display: 'flex', flexDirection: 'column', width: 240, flexShrink: 0, background: c.sidebar, borderRight: `1px solid ${c.border}`, overflow: 'hidden', transition: 'background 0.2s' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 14px', borderBottom: `1px solid ${c.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 24, height: 24, background: c.accent, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FileText size={12} color="white" />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: c.textPrimary }}>Sessions</span>
                </div>
                <button onClick={onToggleCollapse} style={{ padding: 4, border: 'none', background: 'none', cursor: 'pointer', color: c.textMuted, borderRadius: 6 }}>
                    <ChevronLeft size={14} />
                </button>
            </div>

            {/* Upload zone */}
            <div style={{ padding: 10, borderBottom: `1px solid ${c.border}` }}>
                <div
                    onClick={() => inputRef.current?.click()}
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                        borderRadius: 10, cursor: 'pointer', transition: 'all 0.15s',
                        border: `1.5px dashed ${dragging ? c.accent : c.border}`,
                        background: dragging ? (dark ? '#0a2a2a' : '#e0f5f5') : c.surface,
                        opacity: uploading ? 0.6 : 1, pointerEvents: uploading ? 'none' : 'auto',
                    }}
                >
                    <input ref={inputRef} type="file" accept=".pdf" multiple style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />
                    {uploading
                        ? <Loader2 size={16} color={c.accent} className="animate-spin" style={{ flexShrink: 0 }} />
                        : <Upload size={16} color={dragging ? c.accent : c.textMuted} style={{ flexShrink: 0 }} />
                    }
                    <div>
                        <p style={{ fontSize: 12, fontWeight: 500, color: c.textSecondary }}>{uploading ? 'Processing…' : 'Upload PDF(s)'}</p>
                        <p style={{ fontSize: 11, color: c.textMuted }}>Creates a new session</p>
                    </div>
                </div>
            </div>

            {/* Sessions list */}
            <div style={{ flex: 1, overflowY: 'auto', paddingTop: 6, paddingBottom: 6 }}>
                {sessions.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 120, gap: 8, padding: '0 16px', textAlign: 'center' }}>
                        <MessageSquare size={22} color={dark ? '#1a3a3a' : '#c5e8e8'} />
                        <p style={{ fontSize: 12, color: c.textMuted, lineHeight: 1.5 }}>Upload a PDF to start your first session</p>
                    </div>
                ) : (
                    [...sessions].reverse().map(session => (
                        <SessionItem key={session.localId} session={session} active={session.localId === activeId}
                            dark={dark} onSelect={onSelectSession} onDelete={onDeleteSession} onRename={onRenameSession} />
                    ))
                )}
            </div>
        </aside>
    )
}