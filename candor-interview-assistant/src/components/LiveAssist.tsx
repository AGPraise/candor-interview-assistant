import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowUp, Check, Copy, History, RefreshCw, Scissors, Volume2, VolumeX, X } from 'lucide-react'
import MicButton from './MicButton'
import { useSpeechInput } from '../hooks/useSpeechInput'
import { useDualAudio } from '../hooks/useDualAudio'
import { useSpeak } from '../hooks/useSpeak'
import { useLocalStorage } from '../lib/storage'
import { parseAnswer, streamPost } from '../lib/api'
import { EXAMPLE_QUESTIONS } from '../lib/sample'
import { profileStrength, type AnswerSettings, type Profile, type View } from '../lib/types'

interface Entry { id: number; q: string; raw: string }

export default function LiveAssist({ profile, go }: { profile: Profile; go: (v: View) => void }) {
  const [settings, setSettings] = useLocalStorage<AnswerSettings>('candor.settings', {
    tone: 'conversational', length: 'standard', autoAnswer: true,
  })
  const [store, setStore] = useLocalStorage<{ items: Entry[] }>('candor.live.history', { items: [] })
  const history = store.items
  const [text, setText] = useState('')
  const [audioMode, setAudioMode] = useState<'single' | 'dual'>('single')
  const [current, setCurrent] = useState<{ q: string; raw: string; status: 'streaming' | 'done' | 'error'; error?: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const speech = useSpeechInput({ continuous: true })
  const tts = useSpeak()
  const weak = profileStrength(profile) < 20

  const ask = useCallback(async (question: string, override?: Partial<AnswerSettings>) => {
    const q = question.trim()
    if (!q) return
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    tts.stop()
    setCurrent({ q, raw: '', status: 'streaming' })
    setText('')
    speech.reset()
    try {
      const raw = await streamPost('/api/answer', {
        profile,
        question: q,
        settings: { ...settings, ...override },
        history: history.slice(0, 4).reverse().map((h) => ({ q: h.q, a: parseAnswer(h.raw).answer })),
      }, (full) => setCurrent({ q, raw: full, status: 'streaming' }), ac.signal)
      setCurrent({ q, raw, status: 'done' })
      setStore((s) => ({ items: [{ id: Date.now(), q, raw }, ...s.items].slice(0, 25) }))
    } catch (e: any) {
      if (e.name === 'AbortError') return
      setCurrent({ q, raw: '', status: 'error', error: e.message })
    }
  }, [profile, settings, history, setStore, speech, tts])

  const askRef = useRef(ask)
  askRef.current = ask
  const dual = useDualAudio((q) => {
    setText(q)
    if (settings.autoAnswer) askRef.current(q)
  })

  useEffect(() => { if (speech.finalText) setText(speech.finalText) }, [speech.finalText])

  useEffect(() => {
    if (audioMode !== 'single') return
    if (!settings.autoAnswer || !speech.finalText || speech.interim) return
    if (speech.engine === 'server') { askRef.current(speech.finalText); return }
    if (speech.status !== 'listening') return
    const t = setTimeout(() => askRef.current(speech.finalText), 1600)
    return () => clearTimeout(t)
  }, [audioMode, settings.autoAnswer, speech.finalText, speech.interim, speech.lastFinalAt, speech.status, speech.engine])

  const parsed = current ? parseAnswer(current.raw) : null
  const listening = audioMode === 'dual' ? dual.active : speech.status === 'listening'
  const shown = listening && speech.interim ? `${text} ${speech.interim}`.trim() : text
  const copy = async () => {
    if (!parsed) return
    await navigator.clipboard.writeText(parsed.answer)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      {weak && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-ember/40 bg-ember-soft/50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-ember" />
            Candor doesn't know your background yet, so answers will be generic and full of gaps. Add your resume first.</span>
          <button className="btn btn-ink shrink-0 text-sm" onClick={() => go('profile')}>Add background</button>
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section>
          <p className="label">Live assist</p>
          <h1 className="mt-2 font-display text-4xl font-light">What did they ask?</h1>
          <div className="mt-6 flex gap-2">
            <button type="button" className={audioMode === 'single' ? 'btn btn-ink text-sm' : 'btn btn-ghost text-sm'} onClick={() => { setAudioMode('single'); dual.stop() }}>Single mic</button>
            <button type="button" className={audioMode === 'dual' ? 'btn btn-ink text-sm' : 'btn btn-ghost text-sm'} onClick={() => { setAudioMode('dual'); speech.stop() }}>Dual — Video Call</button>
          </div>

          {audioMode === 'dual' ? (
            <div className="mt-4 rounded-3xl border border-line bg-card p-5">
              <p className="text-sm font-medium">Video-call mode</p>
              <p className="mt-1 text-sm text-mute">1. Share your Zoom / Teams tab and tick “Share tab audio”. 2. Your mic is for speaking only — it is never transcribed.</p>
              <div className="mt-4 space-y-3">
                <Meter label="Interviewer" level={dual.interviewerLevel} color="bg-ember" />
                <Meter label="You (not transcribed)" level={dual.myLevel} color="bg-moss" />
              </div>
              {dual.error && <p className="mt-3 text-sm text-ember">{dual.error}</p>}
              <div className="mt-4 flex gap-2">
                {!dual.active
                  ? <button className="btn btn-ink text-sm" onClick={dual.start}>Start dual audio</button>
                  : <button className="btn btn-ghost text-sm" onClick={dual.stop}>Stop dual audio</button>}
                <span className="self-center text-xs text-mute">{dual.transcribing ? 'Transcribing interviewer…' : dual.active ? 'Listening to interviewer…' : 'Not listening'}</span>
              </div>
              <p className="mt-3 text-xs text-mute">On phone Zoom app, system audio can't be captured. Use a laptop for Candor + tab share, phone for speaking.</p>
            </div>
          ) : (
            <div className="mt-4 rounded-3xl border border-line bg-card p-5">
              <div className="flex items-center gap-5">
                <MicButton status={speech.status} onStart={speech.start} onStop={speech.stop} />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{listening ? 'Listening to the interviewer…' : speech.status === 'transcribing' ? 'Transcribing…' : 'Tap to listen'}</p>
                  <p className="mt-0.5 text-mute">{speech.engine === 'server' ? 'Tap again when they finish; we transcribe it for you.' : settings.autoAnswer ? 'Drafts an answer when they pause.' : 'Press send when the question is complete.'}</p>
                  {speech.error && <p className="mt-1 text-ember">{speech.error}</p>}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 rounded-3xl border border-line bg-card p-5">
            <form className="relative" onSubmit={(e) => { e.preventDefault(); ask(shown) }}>
              <textarea className="field min-h-28 resize-none pr-14 text-[1.02rem] leading-relaxed" value={shown} readOnly={listening} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(shown) } }} placeholder="…or type the question here" />
              <button type="submit" disabled={!shown.trim()} aria-label="Get answer" className="absolute right-3 bottom-3 grid h-9 w-9 place-items-center rounded-full bg-ember text-white transition hover:bg-[#c45d30] disabled:opacity-30"><ArrowUp size={18} /></button>
            </form>
            <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Seg label="Tone" value={settings.tone} options={[['conversational', 'Relaxed'], ['polished', 'Polished']]} onChange={(tone) => setSettings((s) => ({ ...s, tone: tone as AnswerSettings['tone'] }))} />
              <Seg label="Length" value={settings.length} options={[['short', 'Short'], ['standard', 'Standard'], ['detailed', 'Detailed']]} onChange={(length) => setSettings((s) => ({ ...s, length: length as AnswerSettings['length'] }))} />
              <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" className="h-4 w-4 accent-[#1f2a24]" checked={settings.autoAnswer} onChange={(e) => setSettings((s) => ({ ...s, autoAnswer: e.target.checked }))} />
                Answer automatically when the interviewer stops talking
              </label>
            </div>
          </div>

          {!current && (
            <div className="mt-6">
              <p className="label">Try one</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button key={q} className="chip hover:border-ink-2 hover:text-ink" onClick={() => ask(q)}>{q}</button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:pt-[4.6rem]">
          {!current ? (
            <div className="grid min-h-80 place-items-center rounded-3xl border border-dashed border-line p-10 text-center">
              <div><p className="font-display text-2xl font-light italic text-ink-2">Your answer appears here.</p><p className="mx-auto mt-2 max-w-xs text-sm text-mute">Written from your background, in a voice you can say out loud without sounding rehearsed.</p></div>
            </div>
          ) : (
            <article className="rise rounded-3xl border border-line bg-card p-6 shadow-[0_30px_60px_-35px_rgb(31_42_36/.4)] sm:p-8">
              <p className="label">They asked</p>
              <p className="mt-1.5 font-display text-lg italic text-ink-2">“{current.q}”</p>
              <div className="my-5 h-px bg-line" />
              <p className="label">You could say</p>
              {current.status === 'error' ? (
                <div className="mt-3 rounded-xl bg-ember-soft/60 p-4 text-sm">{current.error || 'Something went wrong.'} <button className="underline" onClick={() => ask(current.q)}>Try again</button></div>
              ) : !parsed?.answer ? (
                <div className="mt-4 space-y-2.5" aria-label="Drafting answer">{[92, 100, 84, 96, 60].map((w, i) => (<div key={i} className="h-4 animate-pulse rounded bg-paper-2" style={{ width: `${w}%`, animationDelay: `${i * 0.1}s` }} />))}</div>
              ) : (
                <div className={`mt-3 space-y-4 text-[1.15rem] leading-[1.7] text-ink sm:text-[1.22rem] ${current.status === 'streaming' && !current.raw.includes('---NOTES---') ? 'caret' : ''}`}>{parsed.answer.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>
              )}
              {current.status === 'done' && parsed && (
                <>
                  {(parsed.grounded.length > 0 || parsed.gap) && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {parsed.grounded.map((g) => (<span key={g} className="rounded-full bg-moss-soft px-3 py-1 text-xs text-moss">{g}</span>))}
                      {parsed.gap && (<span className="flex items-start gap-1.5 rounded-2xl bg-ember-soft px-3 py-1.5 text-xs text-[#9a4520]"><AlertTriangle size={12} className="mt-0.5 shrink-0" /> {parsed.gap}</span>)}
                    </div>
                  )}
                  <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                    <button className="btn btn-ghost text-sm" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}</button>
                    {tts.supported && (<button className="btn btn-ghost text-sm" onClick={() => (tts.speaking ? tts.stop() : tts.speak(parsed.answer))}>{tts.speaking ? <VolumeX size={14} /> : <Volume2 size={14} />} {tts.speaking ? 'Stop' : 'Hear it'}</button>)}
                    <button className="btn btn-ghost text-sm" onClick={() => ask(current.q)}><RefreshCw size={14} /> Another take</button>
                    <button className="btn btn-ghost text-sm" onClick={() => ask(current.q, { length: 'short' })}><Scissors size={14} /> Shorter</button>
                  </div>
                </>
              )}
            </article>
          )}
          {history.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center justify-between"><p className="label flex items-center gap-2"><History size={13} /> This session</p><button className="text-xs text-mute hover:text-ink" onClick={() => setStore({ items: [] })}>Clear</button></div>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-card/60">
                {history.slice(0, 8).map((h) => (
                  <li key={h.id} className="group flex items-center gap-2">
                    <button className="min-w-0 flex-1 px-4 py-3 text-left" onClick={() => setCurrent({ q: h.q, raw: h.raw, status: 'done' })}><p className="truncate text-sm font-medium">{h.q}</p><p className="truncate text-xs text-mute">{parseAnswer(h.raw).answer}</p></button>
                    <button aria-label="Remove" className="mr-3 rounded-full p-1.5 text-mute opacity-60 hover:bg-paper-2 hover:text-ink group-hover:opacity-100" onClick={() => setStore((s) => ({ items: s.items.filter((x) => x.id !== h.id) }))}><X size={14} /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Meter({ label, level, color }: { label: string; level: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-36 text-xs text-ink-2">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-2"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.round(level * 100)}%` }} /></div>
      <span className="w-8 text-right font-mono text-xs">{Math.round(level * 100)}</span>
    </div>
  )
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map(([v, l]) => (<button key={v} type="button" className="chip" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>))}
      </div>
    </div>
  )
}