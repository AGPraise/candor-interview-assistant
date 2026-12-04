import { useEffect, useState } from 'react'
import { Mic, NotebookPen, UserRound, Home, LogIn, LogOut } from 'lucide-react'
import netlifyIdentity from '@netlify/identity-widget'
import Landing from './components/Landing'
import ProfilePanel from './components/ProfilePanel'
import LiveAssist from './components/LiveAssist'
import Practice from './components/Practice'
import Logo from './components/Logo'
import { useLocalStorage } from './lib/storage'
import { EMPTY_PROFILE, profileStrength, type View } from './lib/types'
import { initIdentity, currentUser, cloudGetProfile, cloudSaveProfile } from './lib/cloud'

const VIEWS: View[] = ['home', 'profile', 'live', 'practice']
const readHash = (): View => {
  const h = window.location.hash.replace('#/', '').replace('#', '') as View
  return VIEWS.includes(h) ? h : 'home'
}

const NAV: { id: View; label: string; icon: typeof Mic }[] = [
  { id: 'profile', label: 'Your background', icon: UserRound },
  { id: 'live', label: 'Live assist', icon: Mic },
  { id: 'practice', label: 'Practice', icon: NotebookPen },
]

export default function App() {
  const [view, setView] = useState<View>(readHash)
  const [profile, setProfile] = useLocalStorage('candor.profile', EMPTY_PROFILE)
  const [user, setUser] = useState<any>(null)
  const [syncState, setSyncState] = useState<'local' | 'syncing' | 'synced' | 'error'>('local')

  useEffect(() => {
    const onHash = () => setView(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    initIdentity()
    setUser(currentUser())
    netlifyIdentity.on('login', async (u) => {
      setUser(u)
      netlifyIdentity.close()
      setSyncState('syncing')
      try {
        const cloud = await cloudGetProfile()
        if (cloud?.profile && (cloud.profile.resume || cloud.profile.targetRole)) {
          setProfile(cloud.profile)
          setSyncState('synced')
        } else {
          await cloudSaveProfile(profile, {})
          setSyncState('synced')
        }
      } catch {
        setSyncState('error')
      }
    })
    netlifyIdentity.on('logout', () => {
      setUser(null)
      setSyncState('local')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return
    setSyncState('syncing')
    const t = setTimeout(async () => {
      try {
        await cloudSaveProfile(profile, {})
        setSyncState('synced')
      } catch {
        setSyncState('error')
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [profile, user])

  const go = (v: View) => {
    window.location.hash = v === 'home' ? '' : `/${v}`
    setView(v)
    window.scrollTo({ top: 0 })
  }

  const strength = profileStrength(profile)

  return (
    <div className="grain min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5">
          <button onClick={() => go('home')} className="flex items-center gap-2.5" aria-label="Candor home">
            <Logo />
          </button>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => go(n.id)}
                className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
                  view === n.id ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2'
                }`}
              >
                <n.icon size={15} />
                {n.label}
                {n.id === 'profile' && strength < 40 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-ember" aria-label="Needs attention" />
                )}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user && (
              <span className="hidden text-xs text-mute sm:block">
                {syncState === 'syncing' ? 'Saving…' : syncState === 'synced' ? '✓ Saved to cloud' : syncState === 'error' ? 'Save failed — kept locally' : ''}
              </span>
            )}
            {!user ? (
              <button className="btn btn-ink flex items-center gap-1.5 text-sm" onClick={() => netlifyIdentity.open()}>
                <LogIn size={14} /> Log in
              </button>
            ) : (
              <button className="btn btn-ghost flex items-center gap-1.5 text-sm" onClick={() => netlifyIdentity.logout()} title={user.email}>
                <LogOut size={14} /> <span className="hidden sm:inline">{user.user_metadata?.full_name || user.email}</span>
              </button>
            )}
            {view === 'home' && (
              <button className="btn btn-ink md:hidden" onClick={() => go(strength < 40 ? 'profile' : 'live')}>
                Open app
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="pb-28 md:pb-16">
        {view === 'home' && <Landing go={go} hasProfile={strength >= 40} />}
        {view === 'profile' && <ProfilePanel profile={profile} setProfile={setProfile} go={go} />}
        {view === 'live' && <LiveAssist profile={profile} go={go} />}
        {view === 'practice' && <Practice profile={profile} go={go} />}
      </main>
      <nav className="fixed inset-x-3 bottom-3 z-40 flex justify-between rounded-full border border-line bg-card/95 p-1.5 shadow-[0_10px_30px_-12px_rgb(31_42_36/.35)] backdrop-blur md:hidden"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        {[{ id: 'home' as View, label: 'Home', icon: Home }, ...NAV].map((n) => (
          <button
            key={n.id}
            onClick={() => go(n.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] transition ${
              view === n.id ? 'bg-ink text-paper' : 'text-ink-2'
            }`}
          >
            <n.icon size={17} />
            {n.label.replace('Your background', 'Background')}
          </button>
        ))}
      </nav>
    </div>
  )
}