export interface Profile {
  name: string
  targetRole: string
  company: string
  resume: string
  highlights: string
  jobDescription: string
}

export const EMPTY_PROFILE: Profile = {
  name: '',
  targetRole: '',
  company: '',
  resume: '',
  highlights: '',
  jobDescription: '',
}

export interface AnswerSettings {
  tone: 'conversational' | 'polished'
  length: 'short' | 'standard' | 'detailed'
  autoAnswer: boolean
}

export interface Feedback {
  score: number
  verdict: string
  strengths: string[]
  improve: string[]
  authenticity: string
  betterAnswer: string
}

export type View = 'home' | 'profile' | 'live' | 'practice'

export function profileStrength(p: Profile) {
  let s = 0
  if (p.targetRole.trim()) s += 15
  if (p.resume.trim().length > 200) s += 45
  else if (p.resume.trim()) s += 20
  if (p.highlights.trim()) s += 25
  if (p.jobDescription.trim()) s += 15
  return Math.min(100, s)
}