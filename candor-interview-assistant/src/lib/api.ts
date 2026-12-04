export async function streamPost(
  url: string,
  body: unknown,
  onText: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `Request failed (${res.status})`)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let full = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    full += dec.decode(value, { stream: true })
    if (full.includes('[[ERROR]]')) throw new Error(full.split('[[ERROR]]')[1].trim())
    onText(full)
  }
  return full
}

export interface ParsedAnswer {
  answer: string
  grounded: string[]
  gap: string
}

export function parseAnswer(raw: string): ParsedAnswer {
  const [answer, notes = ''] = raw.split('---NOTES---')
  const grounded = /GROUNDED:\s*(.*)/i.exec(notes)?.[1]?.trim() ?? ''
  const gap = /GAP:\s*(.*)/i.exec(notes)?.[1]?.trim() ?? ''
  return {
    answer: answer.trim(),
    grounded: grounded && grounded.toLowerCase() !== 'none' ? grounded.split(/,\s*/).filter(Boolean) : [],
    gap: gap.toLowerCase().startsWith('none') ? '' : gap,
  }
}

export async function transcribe(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  const res = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audio: btoa(bin), mimeType: blob.type || 'audio/webm' }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Transcription failed')
  return data.text || ''
}