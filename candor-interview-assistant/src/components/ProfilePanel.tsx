import { useRef, useState } from 'react'
import { FileUp, Sparkles, Trash2 } from 'lucide-react'
import { SAMPLE_PROFILE } from '../lib/sample'
import { profileStrength, type Profile, type View } from '../lib/types'
import { parseResumeFile, cleanResumeText } from '../lib/resume'

export default function ProfilePanel({ profile, setProfile, go }: { profile: Profile; setProfile: (fn: (p: Profile) => Profile) => void; go: (v: View) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileNote, setFileNote] = useState('')
  const strength = profileStrength(profile)

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setFileNote('Reading your resume…')
    try {
      const raw = await parseResumeFile(f)
      const text = cleanResumeText(raw)
      if (!text) throw new Error('empty')
      setProfile((p) => ({ ...p, resume: text }))
      setFileNote(`Loaded ${f.name} — ${text.split(/\s+/).length} words. Check it below, edit if needed.`)
    } catch {
      setFileNote('Could not read that file. Try a text-based PDF or .docx, or paste the text below.')
    }
  }

  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setProfile((p) => ({ ...p, [k]: e.target.value }))

  return (
    <div className="mx-auto max-w-4xl px-5 pt-8">
      <p className="label">Your background</p>
      <h1 className="mt-2 font-display text-4xl font-light">Tell Candor what’s true.</h1>
      <p className="mt-3 max-w-xl text-ink-2">Everything you put here is the only thing Candor is allowed to use. No invention. The more specific your stories, the more human your answers sound.</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={onFile} />
        <button type="button" className="btn btn-ink text-sm" onClick={() => fileRef.current?.click()}><FileUp size={14} /> Upload PDF / Word</button>
        <button type="button" className="btn btn-ghost text-sm" onClick={() => { setProfile(() => SAMPLE_PROFILE); setFileNote('Loaded sample profile — replace it with your own when ready.') }}><Sparkles size={14} /> Try sample</button>
        <button type="button" className="btn btn-ghost text-sm" onClick={() => { setProfile(() => ({ name: '', targetRole: '', company: '', resume: '', highlights: '', jobDescription: '' })); setFileNote('Cleared.') }}><Trash2 size={14} /> Clear</button>
      </div>
      {fileNote && <p className="mt-3 text-sm text-mute">{fileNote}</p>}

      <div className="mt-6">
        <div className="flex justify-between text-xs text-mute"><span>Profile strength</span><span>{strength}%</span></div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-2"><div className="h-full bg-moss transition-all" style={{ width: `${strength}%` }} /></div>
      </div>

      <div className="mt-8 space-y-6">
        <Field label="Your name" value={profile.name} onChange={set('name')} placeholder="e.g. Gideon Amuda" />
        <Field label="Role you're interviewing for" value={profile.targetRole} onChange={set('targetRole')} placeholder="e.g. Customer Support Lead" />
        <Field label="Company (optional)" value={profile.company} onChange={set('company')} placeholder="e.g. Fernway Logistics" />
        <Area label="Resume / work history — paste or upload PDF/Word" value={profile.resume} onChange={set('resume')} placeholder="Paste your resume here, or upload a PDF/Word file above..." rows={10} />
        <Area label="Stories, wins & context in your own words" value={profile.highlights} onChange={set('highlights')} placeholder="Biggest save, disagreement with manager, weakness you're working on..." rows={6} />
        <Area label="Job description" value={profile.jobDescription} onChange={set('jobDescription')} placeholder="Paste the job description for this role..." rows={6} />
      </div>

      <button className="btn btn-ink mt-8" onClick={() => go('live')}>Use this background → Live Assist</button>
      <p className="mt-3 text-xs text-mute">Stored in this browser (localStorage). If you log in, it also syncs to your cloud account.</p>
    </div>
  )
}

function Field({ label, value, onChange, placeholder }: any) {
  return (
    <div><label className="label">{label}</label><input className="field mt-2" value={value} onChange={onChange} placeholder={placeholder} /></div>
  )
}
function Area({ label, value, onChange, placeholder, rows }: any) {
  return (
    <div><label className="label">{label}</label><textarea className="field mt-2 min-h-32" value={value} onChange={onChange} placeholder={placeholder} rows={rows} /></div>
  )
}