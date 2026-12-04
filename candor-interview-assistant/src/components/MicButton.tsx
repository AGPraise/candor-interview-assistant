import { Mic, Square } from 'lucide-react'

export default function MicButton({ status, onStart, onStop }: { status: string; onStart: () => void; onStop: () => void }) {
  const listening = status === 'listening'
  return (
    <button
      onClick={listening ? onStop : onStart}
      className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-white transition ${listening ? 'bg-ember animate-pulse' : 'bg-ink hover:opacity-90'}`}
      aria-label={listening ? 'Stop listening' : 'Start listening'}
    >
      {listening ? <Square size={20} /> : <Mic size={22} />}
    </button>
  )
}