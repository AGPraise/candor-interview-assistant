import { useCallback, useEffect, useRef, useState } from 'react'
import { transcribe } from '../lib/api'

export function useDualAudio(onQuestion: (text: string) => void) {
  const [active, setActive] = useState(false)
  const [interviewerLevel, setInterviewerLevel] = useState(0)
  const [myLevel, setMyLevel] = useState(0)
  const [error, setError] = useState('')
  const [transcribing, setTranscribing] = useState(false)

  const streamsRef = useRef<MediaStream[]>([])
  const recRef = useRef<MediaRecorder | null>(null)
  const ctxsRef = useRef<AudioContext[]>([])
  const rafRef = useRef<number>(0)
  const onQuestionRef = useRef(onQuestion)
  onQuestionRef.current = onQuestion

  const meter = (stream: MediaStream, set: (v: number) => void) => {
    const ctx = new AudioContext()
    ctxsRef.current.push(ctx)
    const src = ctx.createMediaStreamSource(stream)
    const an = ctx.createAnalyser()
    an.fftSize = 256
    src.connect(an)
    const data = new Uint8Array(an.frequencyBinCount)
    const tick = () => {
      an.getByteFrequencyData(data)
      const avg = data.reduce((a, b) => a + b, 0) / data.length / 255
      set(Math.min(1, avg * 2.2))
      rafRef.current = requestAnimationFrame(tick)
    }
    tick()
  }

  const stop = useCallback(() => {
    recRef.current?.stop()
    streamsRef.current.forEach(s => s.getTracks().forEach(t => t.stop()))
    ctxsRef.current.forEach(c => c.close())
    cancelAnimationFrame(rafRef.current)
    streamsRef.current = []; ctxsRef.current = []
    setActive(false); setInterviewerLevel(0); setMyLevel(0); setTranscribing(false)
  }, [])

  const start = useCallback(async () => {
    setError('')
    try {
      const tabStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      if (!tabStream.getAudioTracks().length) throw new Error('No tab audio. Re-share and tick "Share tab audio".')
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamsRef.current = [tabStream, micStream]
      meter(tabStream, setInterviewerLevel)
      meter(micStream, setMyLevel)
      const audioOnly = new MediaStream(tabStream.getAudioTracks())
      const rec = new MediaRecorder(audioOnly, { mimeType: 'audio/webm' })
      recRef.current = rec
      rec.ondataavailable = async (e) => {
        if (!e.data.size) return
        setTranscribing(true)
        try {
          const text = await transcribe(new Blob([e.data], { type: 'audio/webm' }))
          if (text.trim().length > 3) onQuestionRef.current(text.trim())
        } catch {}
        setTranscribing(false)
      }
      rec.start(2500)
      setActive(true)
      tabStream.getVideoTracks()[0]?.addEventListener('ended', stop)
    } catch (err: any) {
      setError(err?.message || 'Could not start dual audio. Share the tab and tick "Share tab audio".')
      stop()
    }
  }, [stop])

  useEffect(() => () => stop(), [stop])
  return { active, interviewerLevel, myLevel, error, transcribing, start, stop }
}