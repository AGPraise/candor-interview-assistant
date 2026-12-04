# Candor — AI Interview Assistant

Candor helps job candidates answer interview questions honestly and naturally. You give it your real background (resume, stories, job description). It then:

- **Live assist:** listens to the interviewer through your microphone, or takes a typed question, and drafts an answer you can say out loud. Each answer lists the facts from your background it used and flags any gaps.
- **Practice:** runs a mock interview. An AI interviewer asks questions tailored to the role and reads them aloud. You answer by voice or text and get a score, notes, an authenticity check, and a tighter version of your answer.

Two rules are built into every prompt: never invent experience and sound like a person, not an AI. Both live in `netlify/server/prompts.ts`.

It works in any modern browser, on desktop and mobile, and can be installed as an app on your home screen.

## Features

- PDF / DOCX resume upload — parsed in your browser, never sent to a server except as part of your profile when you ask for an answer
- Separate interviewer + candidate audio for video-call setups (Dual Audio mode)
- Accounts + cloud save with Netlify Identity + Netlify DB — your background follows you across devices, with localStorage fallback offline

## Tech

Frontend: React 19, Vite, Tailwind CSS v4, lucide icons
Backend: Netlify Server (`netlify/server/index.ts`), which serves `/api/*`
AI: Netlify AI Gateway (no API keys needed)
- Claude Opus 5.5 writes the answers and the coaching feedback
- Claude Haiku 5.5 writes the practice questions
- Gemini 3 Flash transcribes speech in browsers without built-in speech recognition
Voice: Web Speech API in Chrome/Edge/Safari. Other browsers record with MediaRecorder and send audio to the server for transcription. Answers are read aloud with speechSynthesis.
Storage: localStorage by default. If you log in, profile syncs to Netlify DB.

## Run locally

Requires Node 24+ and Netlify CLI (27.17+).

```bash
npm install
netlify link
netlify db init   # once, for cloud save
netlify dev --port 8889