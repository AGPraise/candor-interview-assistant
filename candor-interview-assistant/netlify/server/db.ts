import { neon } from '@netlify/neon'

export const sql = neon()

export function getUserId(req: Request): string | null {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return null
  try {
    const payload = JSON.parse(Buffer.from(auth.split('.')[1], 'base64').toString())
    return payload.sub || payload.user_id || null
  } catch { return null }
}

export function getEmail(req: Request): string {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return ''
  try {
    const payload = JSON.parse(Buffer.from(auth.split('.')[1], 'base64').toString())
    return payload.email || ''
  } catch { return '' }
}