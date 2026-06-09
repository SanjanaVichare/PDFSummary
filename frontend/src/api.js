const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

/**
 * Upload PDFs and get a session_id back.
 * @param {File[]} files
 * @returns {Promise<{session_id: string, files: Array}>}
 */
export async function uploadPDFs(files) {
  const form = new FormData()
  for (const file of files) {
    form.append('files', file)
  }
  const res = await fetch(`${API_URL}/upload`, { method: 'POST', body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

/**
 * Send a question and stream the response.
 * Calls onSources(sources[]) once, then onToken(text) for each chunk,
 * then onDone() or onError(message).
 */
export async function streamQuery({ sessionId, question, history, onSources, onToken, onDone, onError }) {
  const res = await fetch(`${API_URL}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, question, history }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Query failed' }))
    onError?.(err.detail || 'Query failed')
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() // keep incomplete line

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const raw = line.slice(6).trim()
      if (!raw) continue
      try {
        const event = JSON.parse(raw)
        if (event.type === 'sources') onSources?.(event.sources)
        else if (event.type === 'token') onToken?.(event.text)
        else if (event.type === 'done') onDone?.()
        else if (event.type === 'error') onError?.(event.message)
      } catch {
        // skip malformed events
      }
    }
  }
  onDone?.()
}

/**
 * Clear a session on the server.
 */
export async function resetSession(sessionId) {
  await fetch(`${API_URL}/reset`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId }),
  })
}
export async function getUsage() {
  const res = await fetch(`${API_URL}/usage`)
  return res.json()
}