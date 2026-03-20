import OpenAI from 'openai'
import { z } from 'zod'
import type { Language, SessionFeedback } from '@/types'

const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com',
})

const SYSTEM_PROMPT = `You are an expert spoken communication coach specialising in logical expression and verbal summarisation.

Your task: evaluate how well a user verbally summarised the given source content.

Score across four dimensions (25 points each, total 100):

1. COMPLETENESS (25pts)
   Did they cover the key information?
   What critical points were missing or well-preserved?

2. LOGIC (25pts)
   Was the order clear and logical?
   Did the structure make sense independently of the source?

3. CONCISENESS (25pts)
   Were there filler words, repetition, or circular sentences?
   Did they say the same thing multiple ways?

4. TIMING (25pts)
   Was the length appropriate for the level?
   Too short = missed content. Too long = not concise.

CRITICAL: Respond ONLY in valid JSON matching this exact structure.
No markdown. No preamble. No explanation outside the JSON.
Language of feedback must match the 'language' field in the request.

{
  "score": <integer 0-100>,
  "summary": "<2-3 sentence overall comment>",
  "dimensions": {
    "completeness": { "score": <integer 0-25>, "comment": "<string>" },
    "logic":        { "score": <integer 0-25>, "comment": "<string>" },
    "conciseness":  { "score": <integer 0-25>, "comment": "<string>" },
    "timing":       { "score": <integer 0-25>, "comment": "<string>" }
  },
  "highlights":   ["<string>", "<string>"],
  "improvements": ["<string>", "<string>"]
}`

const DimensionScoreSchema = z.object({
  score: z.number().int().min(0).max(25),
  comment: z.string(),
})

export const SessionFeedbackSchema = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string(),
  dimensions: z.object({
    completeness: DimensionScoreSchema,
    logic: DimensionScoreSchema,
    conciseness: DimensionScoreSchema,
    timing: DimensionScoreSchema,
  }),
  highlights: z.array(z.string()).min(1),
  improvements: z.array(z.string()).min(1),
})

function buildUserPrompt(
  exerciseContent: string,
  transcript: string,
  durationSeconds: number,
  targetDurationSeconds: number,
  language: Language,
): string {
  return `SOURCE CONTENT:
${exerciseContent}

USER SUMMARY (${durationSeconds}s, target: ${targetDurationSeconds}s):
${transcript}

Language for feedback: ${language === 'zh' ? 'Chinese (Simplified)' : 'English'}

Evaluate and return JSON.`
}

function parseResponse(raw: string): SessionFeedback {
  // Strip markdown code fences DeepSeek occasionally adds
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

  const parsed = JSON.parse(cleaned)
  return SessionFeedbackSchema.parse(parsed)
}

export async function scoreSummary(params: {
  exerciseContent: string
  transcript: string
  durationSeconds: number
  targetDurationSeconds: number
  language: Language
}): Promise<SessionFeedback> {
  const userPrompt = buildUserPrompt(
    params.exerciseContent,
    params.transcript,
    params.durationSeconds,
    params.targetDurationSeconds,
    params.language,
  )

  const callDeepSeek = async () => {
    const response = await client.chat.completions.create({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    })
    return response.choices[0].message.content ?? ''
  }

  let raw: string
  try {
    raw = await callDeepSeek()
    return parseResponse(raw)
  } catch {
    // Retry once after 2 seconds
    await new Promise((r) => setTimeout(r, 2000))
    raw = await callDeepSeek()
    return parseResponse(raw)
  }
}
