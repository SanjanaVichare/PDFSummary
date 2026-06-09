import { useState } from 'react'
import { ChevronDown, ChevronUp, BookOpen } from 'lucide-react'
import { t } from '../theme'

export default function SourceDrawer({ sources, dark }) {
  const [open, setOpen] = useState(false)
  const c = t(dark)
  if (!sources || sources.length === 0) return null

  return (
    <div style={{ marginTop: 5, borderRadius: 10, overflow: 'hidden', border: `1px solid ${c.border}` }}>
      <button onClick={() => setOpen(v => !v)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 500, color: c.textMuted }}
        onMouseEnter={e => e.currentTarget.style.background = dark ? '#0a2222' : '#e8f8f8'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <BookOpen size={11} color={c.textMuted} />
          {sources.length} source{sources.length !== 1 ? 's' : ''}
        </span>
        {open ? <ChevronUp size={11} color={c.textMuted} /> : <ChevronDown size={11} color={c.textMuted} />}
      </button>

      {open && (
        <div className="animate-fade-in" style={{ borderTop: `1px solid ${c.border}` }}>
          {sources.map((src, i) => (
            <div key={i} style={{ padding: '8px 12px', background: dark ? '#091c1c' : '#f8fdfd', borderBottom: i < sources.length - 1 ? `1px solid ${c.borderSoft}` : 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: c.accent, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>{src.doc}</span>
                <span style={{ fontSize: 11, color: c.textMuted, flexShrink: 0 }}>page {src.page}</span>
              </div>
              <p style={{ fontSize: 11, color: c.textMuted, lineHeight: 1.5, fontFamily: 'JetBrains Mono, monospace', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{src.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}