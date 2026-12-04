import netlifyIdentity from '@netlify/identity-widget'

export function initIdentity() {
  netlifyIdentity.init()
  return netlifyIdentity
}

export function getToken(): string | null {
  const user = netlifyIdentity.currentUser()
  return user?.token?.access_token || null
}

export function currentUser() {
  return netlifyIdentity.currentUser()
}

export async function cloudGetProfile() {
  const token = getToken()
  if (!token) return null
  const res = await fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) return null
  return res.json()
}

export async function cloudSaveProfile(profile: any, settings: any) {
  const token = getToken()
  if (!token) return
  await fetch('/api/profile', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ profile, settings }),
  })
}