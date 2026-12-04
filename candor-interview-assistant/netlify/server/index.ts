import type { Config } from '@netlify/server'
import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenAI } from '@google/genai'
import {
  feedbackSystem,
  liveAnswerSystem,
  questionSystem,
  type AnswerSettings,
  type Profile,
} from './prompts.ts'
import { sql, getUserId, getEmail } from './db.ts'

const anthropic = new Anthropic()
let gemini: GoogleGenAI | undefined
const getGemini = () => (gemini ??= new GoogleGenAI({}))

const ANSWER_MODEL = 'claude-opus-5-5'
const FAST_MODEL = 'claude-haiku-5-5'
const TRANSCRIBE_MODEL = 'gemini-3-flash-preview'

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

function cleanProfile(raw: any): Profile {
  const p = raw && typeof raw === 'object' ? raw : {}
  return {
    name: clip(p.name, 120),
    targetRole: clip(p.targetRole, 200),
    company: clip(p.company, 200),
    resume: clip(p.resume, 20000),
    highlights: clip(p.highlights, 8000),
    jobDescription: clip(p.jobDescription, 10000),
  }
}

const json = (data: unknown, status = 200) => Response.json(data, { status })

function streamClaude(opts: {
  model: string
  system: string
  messages: Anthropic.MessageParam[]
  maxTokens: number
  effort?: 'low' | 'medium' | 'high'
}): Response {
  const enc = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const stream = await anthropic.messages.create({
          model: opts.model,
          max_tokens: opts.maxTokens,
          output_config: { effort: opts.effort ?? 'low' },
          system: opts.system,
          messages: opts.messages,
          stream: true,
        })
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(enc.encode(event.delta.text))
          } else if (event.type === 'message_delta' && event.delta.stop_reason === 'refusal') {
            controller.enqueue(enc.encode('\n[[ERROR]] That question could not be answered. Try rephrasing it.'))
          }
        }
      } catch (err) {
        console.error('AI stream failed', err)
        controller.enqueue(enc.encode('\n[[ERROR]] The assistant could not respond. Please try again.'))
      } finally {
        controller.close()
      }
    },
  })
  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

async function handleAnswer(req: Request) {
  const body = await req.json().catch(() => null)
  const question = clip(body?.question, 2000).trim()
  if (!question) return json({ error: 'Question is required' }, 400)
  const settings: AnswerSettings = {
    tone: body?.settings?.tone === 'polished' ? 'polished' : 'conversational',
    length: ['short', 'standard', 'detailed'].includes(body?.settings?.length) ? body.settings.length : 'standard',
  }
  const history: { q: string; a: string }[] = Array.isArray(body?.history) ? body.history.slice(-4) : []
  const messages: Anthropic.MessageParam[] = []
  for (const h of history) {
    messages.push({ role: 'user', content: `Interviewer asked: ${clip(h.q, 2000)}` })
    messages.push({ role: 'assistant', content: clip(h.a, 3000) || '(no answer)' })
  }
  messages.push({ role: 'user', content: `Interviewer asked: ${question}` })
  return streamClaude({
    model: ANSWER_MODEL,
    system: liveAnswerSystem(cleanProfile(body?.profile), settings),
    messages,
    maxTokens: 4000,
    effort: 'low',
  })
}

const QUESTION_KINDS = ['behavioral', 'technical', 'role-specific', 'motivation and culture fit', 'situational']

async function handleQuestion(req: Request) {
  const body = await req.json().catch(() => null)
  const kind = QUESTION_KINDS.includes(body?.kind)
    ? body.kind
    : QUESTION_KINDS[Math.floor(Math.random() * QUESTION_KINDS.length)]
  const asked: string[] = Array.isArray(body?.asked) ? body.asked.slice(-15).map((q: unknown) => clip(q, 400)) : []
  return streamClaude({
    model: FAST_MODEL,
    system: questionSystem(cleanProfile(body?.profile), kind),
    messages: [
      {
        role: 'user',
        content: asked.length
          ? `Already asked:\n${asked.map((q) => `- ${q}`).join('\n')}\n\nAsk the next question.`
          : 'Ask the first question.',
      },
    ],
    maxTokens: 1500,
    effort: 'low',
  })
}

async function handleFeedback(req: Request) {
  const body = await req.json().catch(() => null)
  const question = clip(body?.question, 2000).trim()
  const answer = clip(body?.answer, 8000).trim()
  if (!question || !answer) return json({ error: 'Question and answer are required' }, 400)
  return streamClaude({
    model: ANSWER_MODEL,
    system: feedbackSystem(cleanProfile(body?.profile)),
    messages: [{ role: 'user', content: `Question: ${question}\n\nCandidate's answer: ${answer}` }],
    maxTokens: 6000,
    effort: 'medium',
  })
}

async function handleTranscribe(req: Request) {
  const body = await req.json().catch(() => null)
  const audio = typeof body?.audio === 'string' ? body.audio : ''
  const mimeType = clip(body?.mimeType, 80) || 'audio/webm'
  if (!audio) return json({ error: 'Audio is required' }, 400)
  if (audio.length > 14_000_000) return json({ error: 'Recording is too long' }, 413)
  try {
    const result = await getGemini().models.generateContent({
      model: TRANSCRIBE_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { data: audio, mimeType: mimeType.split(';')[0] } },
            {
              text: 'Transcribe this speech verbatim in its original language. Return only the transcript text, with normal punctuation. If there is no speech, return an empty string.',
            },
          ],
        },
      ],
    })
    return json({ text: (result.text ?? '').trim() })
  } catch (err) {
    console.error('Transcription failed', err)
    return json({ error: 'Transcription failed' }, 502)
  }
}

async function handleGetProfile(req: Request) {
  const userId = getUserId(req)
  if (!userId) return json({ error: 'Login required' }, 401)
  const rows = await sql`SELECT profile, settings, updated_at FROM profiles WHERE user_id = ${userId}`
  if (!rows.length) return json({ profile: null, settings: null })
  return json(rows[0])
}

async function handleSaveProfile(req: Request) {
  const userId = getUserId(req)
  if (!userId) return json({ error: 'Login required' }, 401)
  const body = await req.json().catch(() => null)
  const profile = cleanProfile(body?.profile)
  const settings = body?.settings && typeof body.settings === 'object' ? body.settings : {}
  await sql`
    INSERT INTO profiles (user_id, email, profile, settings, updated_at)
    VALUES (${userId}, ${getEmail(req)}, ${JSON.stringify(profile)}, ${JSON.stringify(settings)}, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
      profile = EXCLUDED.profile,
      settings = EXCLUDED.settings,
      updated_at = NOW()
  `
  return json({ ok: true })
}

async function handleHistory(req: Request) {
  const userId = getUserId(req)
  if (!userId) return json({ error: 'Login required' }, 401)
  if (req.method === 'GET') {
    const rows = await sql`SELECT kind, q, raw, created_at FROM history WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 25`
    return json({ items: rows })
  }
  const body = await req.json().catch(() => null)
  await sql`INSERT INTO history (user_id, kind, q, raw) VALUES (${userId}, ${String(body?.kind || 'live')}, ${clip(body?.q, 2000)}, ${clip(body?.raw, 20000)})`
  return json({ ok: true })
}

export default async (req: Request) => {
  const { pathname } = new URL(req.url)
  if (req.method !== 'POST' && req.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
  switch (pathname) {
    case '/api/answer':
      return handleAnswer(req)
    case '/api/practice/question':
      return handleQuestion(req)
    case '/api/practice/feedback':
      return handleFeedback(req)
    case '/api/transcribe':
      return handleTranscribe(req)
    case '/api/profile':
      return req.method === 'GET' ? handleGetProfile(req) : handleSaveProfile(req)
    case '/api/history':
      return handleHistory(req)
    default:
      return json({ error: 'Not found' }, 404)
  }
}

export const config: Config = { path: '/api/*' }