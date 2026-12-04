import { useCallback, useEffect, useRef, useState } from 'react'
import { transcribe } from '../lib/api'

type Engine = 'browser' | 'server' | 'none'
type Status = 'idle' | 'listening' | 'transcribing'

function getRecognitionCtor(): any {
  if (typeof window === 'undefined') return null
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null
}

export function useSpeechInput({ continuous = true }: { continuous?: boolean } = {}) {
  const [engine] = useState<Engine>(() => {
    if (getRecognitionCtor()) return 'browser'
    if (typeof window !== 'undefined' && 'MediaRecorder' in window && navigator.mediaDevices?.getUserMedia) return 'server'
    return 'none'
  })
  const [status, setStatus] = useState<Status>('idle')
  const [finalText, setFinalText] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const [lastFinalAt, setLastFinalAt] = useState(0)

  const wantRef = useRef(false)
  const recRef = useRef<any>(null)
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const startBrowser = useCallback(() => {
    const Ctor = getRecognitionCtor()
    const rec = new Ctor()
    rec.continuous = continuous
    rec.interimResults = true
    rec.lang = navigator.language || 'en-US'
    rec.onresult = (e: any) => {
      let interimText = ''
      let added = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) added += r[0].transcript
        else interimText += r[0].transcript
      }
      if (added) {
        setFinalText((t) => (t ? `${t} ${added.trim()}` : added.trim()))
        setLastFinalAt(Date.now())
      }
      setInterim(interimText)
    }
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('Microphone access was blocked. Allow it in your browser settings to use voice.')
        wantRef.current = false
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        setError('Voice input hiccuped. Tap the mic to try again.')
      }
    }
    rec.onend = () => {
      setInterim('')
      if (wantRef.current && continuous) {
        try { rec.start(); return } catch {}
      }
      wantRef.current = false
      setStatus('idle')
    }
    recRef.current = rec
    rec.start()
  }, [continuous])

  const startServer = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const rec = new MediaRecorder(stream)
    chunksRef.current = []
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data)
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunksRef.current, { type: rec.mimeType })
      if (!blob.size) return setStatus('idle')
      setStatus('transcribing')
      try {
        const text = await transcribe(blob)
        if (text) {
          setFinalText((t) => (t ? `${t} ${text}` : text))
          setLastFinalAt(Date.now())
        }
      } catch (e: any) {
        setError(e.message || 'Could not transcribe that recording.')
      }
      setStatus('idle')
    }
    mediaRef.current = rec
    rec.start()
  }, [])

  const start = useCallback(async () => {
    setError('')
    if (engine === 'none') return setError('Voice input is not supported in this browser. You can type instead.')
    wantRef.current = true
    setStatus('listening')
    try {
      if (engine === 'browser') startBrowser()
      else await startServer()
    } catch (e: any) {
      wantRef.current = false
      setStatus('idle')
      setError(e?.name === 'NotAllowedError' ? 'Microphone access was blocked.' : 'Could not start the microphone.')
    }
  }, [engine, startBrowser, startServer])

  const stop = useCallback(() => {
    wantRef.current = false
    if (engine === 'browser') recRef.current?.stop()
    else if (mediaRef.current?.state === 'recording') mediaRef.current.stop()
    else setStatus('idle')
  }, [engine])

  const reset = useCallback(() => {
    setFinalText('')
    setInterim('')
  }, [])

  useEffect(() => () => {
    wantRef.current = false
    recRef.current?.abort?.()
    if (mediaRef.current?.state === 'recording') mediaRef.current.stop()
  }, [])

  return { engine, status, finalText, interim, error, lastFinalAt, start, stop, reset, setFinalText }
}