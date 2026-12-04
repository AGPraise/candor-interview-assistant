import { useCallback, useEffect, useState } from 'react'

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices()
  const lang = (navigator.language || 'en-US').slice(0, 2)
  const local = voices.filter((v) => v.lang.startsWith(lang))
  const pool = local.length ? local : voices
  return (
    pool.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) ||
    pool.find((v) => /google|samantha|daniel|serena|aria|jenny/i.test(v.name)) ||
    pool[0]
  )
}

export function useSpeak() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    if (!supported) return
    speechSynthesis.getVoices()
    return () => speechSynthesis.cancel()
  }, [supported])

  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      if (!supported || !text.trim()) return onEnd?.()
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      const v = pickVoice()
      if (v) u.voice = v
      u.rate = 1
      u.pitch = 1
      u.onstart = () => setSpeaking(true)
      u.onend = u.onerror = () => {
        setSpeaking(false)
        onEnd?.()
      }
      speechSynthesis.speak(u)
    },
    [supported],
  )

  const stop = useCallback(() => {
    if (supported) speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  return { supported, speaking, speak, stop }
}