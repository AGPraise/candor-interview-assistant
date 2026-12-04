import { Mic, NotebookPen, ShieldCheck, Upload, AudioLines } from 'lucide-react'
import type { View } from '../lib/types'

export default function Landing({ go, hasProfile }: { go: (v: View) => void; hasProfile: boolean }) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-10">
      <p className="label">AI Interview Assistant</p>
      <h1 className="mt-3 font-display text-5xl font-light leading-tight sm:text-6xl">
        Honest answers,<br />in your own voice.
      </h1>
      <p className="mt-5 max-w-xl text-lg text-ink-2 leading-relaxed">
        Candor listens to interview questions and drafts natural, truthful answers from your real background. Never invents experience. Never sounds like AI.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button className="btn btn-ink" onClick={() => go(hasProfile ? 'live' : 'profile')}>Start live assist →</button>
        <button className="btn btn-ghost" onClick={() => go('practice')}>Try a mock interview</button>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Mic, title: 'Live Assist', desc: 'Hear the question, get a sayable answer in seconds, with GROUNDED facts and GAP flags.' },
          { icon: NotebookPen, title: 'Practice', desc: 'AI interviewer asks role-specific questions. You answer by voice or text, get score + tighter version.' },
          { icon: ShieldCheck, title: 'Never invents', desc: 'If your background doesn\'t cover it, it bridges honestly instead of faking it.' },
        ].map((f) => (
          <div key={f.title} className="rounded-3xl border border-line bg-card p-6">
            <f.icon size={20} className="text-ember" />
            <h3 className="mt-3 font-medium">{f.title}</h3>
            <p className="mt-1.5 text-sm text-mute leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-line bg-card p-6 flex gap-4">
          <Upload size={20} className="text-ember shrink-0" />
          <div><h3 className="font-medium">PDF / Word Resume Upload</h3><p className="mt-1 text-sm text-mute">Drop your resume, it fills your profile in your browser. Nothing is uploaded to a server.</p></div>
        </div>
        <div className="rounded-3xl border border-line bg-card p-6 flex gap-4">
          <AudioLines size={20} className="text-ember shrink-0" />
          <div><h3 className="font-medium">Dual Audio for Video Calls</h3><p className="mt-1 text-sm text-mute">Interviewer audio from the shared tab, your mic separate and never transcribed.</p></div>
        </div>
      </div>
    </div>
  )
}