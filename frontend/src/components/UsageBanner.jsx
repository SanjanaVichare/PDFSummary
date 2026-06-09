import { useEffect, useState } from 'react'
import { getUsage } from '../api'
import { AlertTriangle, X } from 'lucide-react'
import { t } from '../theme'

export default function UsageBanner({ dark }) {
    const [usage, setUsage] = useState(null)
    const [dismissed, setDismissed] = useState(false)
    const c = t(dark)

    useEffect(() => {
        getUsage().then(setUsage).catch(() => { })
        const interval = setInterval(() => getUsage().then(setUsage).catch(() => { }), 60000)
        return () => clearInterval(interval)
    }, [])

    if (!usage || dismissed) return null

    const qPct = usage.questions_pct
    const uPct = usage.uploads_pct
    const isWarning = qPct >= 90 || uPct >= 90
    const isBlocked = usage.questions >= usage.max_questions || usage.uploads >= usage.max_uploads

    if (!isWarning && !isBlocked) return null

    return (
        <div style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px',
            background: isBlocked ? '#7f1d1d' : '#78350f',
            borderBottom: `1px solid ${isBlocked ? '#991b1b' : '#92400e'}`,
            flexShrink: 0,
        }}>
            <AlertTriangle size={14} color={isBlocked ? '#fca5a5' : '#fcd34d'} style={{ flexShrink: 0 }} />
            <p style={{ fontSize: 12, color: isBlocked ? '#fca5a5' : '#fcd34d', flex: 1 }}>
                {isBlocked
                    ? `Daily limit reached — ${usage.questions}/${usage.max_questions} questions, ${usage.uploads}/${usage.max_uploads} uploads used. Resets at midnight.`
                    : `Approaching daily limit — ${usage.questions}/${usage.max_questions} questions (${qPct}%), ${usage.uploads}/${usage.max_uploads} uploads (${uPct}%) used today.`
                }
            </p>
            <button onClick={() => setDismissed(true)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#fcd34d', padding: 2, flexShrink: 0 }}>
                <X size={13} />
            </button>
        </div>
    )
}