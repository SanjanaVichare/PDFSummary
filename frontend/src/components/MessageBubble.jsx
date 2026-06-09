import { t } from '../theme'
import SourceDrawer from './SourceDrawer'

function TypingDots({ dark }) {
  const c = t(dark)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '10px 14px' }}>
      <span className="typing-dot" style={{ background: c.textMuted }} />
      <span className="typing-dot" style={{ background: c.textMuted }} />
      <span className="typing-dot" style={{ background: c.textMuted }} />
    </div>
  )
}

export default function MessageBubble({ message, dark }) {
  const c = t(dark)
  const isUser = message.role === 'user'

  if (message.typing) {
    return (
      <div className="animate-fade-in" style={{ display: 'flex', justifyContent: 'flex-start' }}>
        <div style={{ borderRadius: '14px 14px 14px 3px', background: c.aiBubble, border: `1px solid ${c.aiBorder}` }}>
          <TypingDots dark={dark} />
        </div>
      </div>
    )
  }

  if (isUser) {
    return (
      <div className="animate-slide-up" style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ maxWidth: '75%', padding: '10px 14px', borderRadius: '14px 14px 3px 14px', background: c.userBubble, color: c.userText, fontSize: 13, lineHeight: 1.6 }}>
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up" style={{ display: 'flex', justifyContent: 'flex-start' }}>
      <div style={{ maxWidth: '82%' }}>
        <div style={{ padding: '10px 14px', borderRadius: '14px 14px 14px 3px', background: c.aiBubble, border: `1px solid ${c.aiBorder}`, fontSize: 13, lineHeight: 1.7, color: c.textPrimary, whiteSpace: 'pre-wrap' }}>
          {message.content || <TypingDots dark={dark} />}
        </div>
        <SourceDrawer sources={message.sources} dark={dark} />
      </div>
    </div>
  )
}