import OpenAI from 'openai'
import type { Language } from '@/types'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const LANGUAGE_HINTS: Record<Language, string> = {
  zh: 'zh',
  en: 'en',
}

export async function transcribeAudio(
  audioBlob: Blob,
  language: Language,
  mimeType: string,
): Promise<string> {
  // OpenAI SDK requires a File-like object with a name so it can infer the format
  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm'
  const file = new File([audioBlob], `recording.${extension}`, { type: mimeType })

  const response = await openai.audio.transcriptions.create({
    file,
    model: 'whisper-1',
    language: LANGUAGE_HINTS[language],
    response_format: 'text',
  })

  return response as unknown as string
}
