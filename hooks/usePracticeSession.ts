'use client'

import { useCallback, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { SessionFeedback, Language } from '@/types'

export type SessionStatus = 'idle' | 'transcribing' | 'scoring' | 'done' | 'error'

interface UsePracticeSessionResult {
  status: SessionStatus
  feedback: SessionFeedback | null
  sessionId: string | null
  errorMessage: string | null
  submit: (params: {
    audioBlob: Blob
    mimeType: string
    durationSeconds: number
    exerciseId: string
    language: Language
  }) => Promise<void>
  reset: () => void
}

export function usePracticeSession(): UsePracticeSessionResult {
  const [status, setStatus] = useState<SessionStatus>('idle')
  const [feedback, setFeedback] = useState<SessionFeedback | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const submit = useCallback(
    async ({
      audioBlob,
      mimeType,
      durationSeconds,
      exerciseId,
      language,
    }: {
      audioBlob: Blob
      mimeType: string
      durationSeconds: number
      exerciseId: string
      language: Language
    }) => {
      setStatus('transcribing')
      setErrorMessage(null)

      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token

      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}

      // Step 1: Transcribe
      let transcript: string
      try {
        const formData = new FormData()
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
        formData.append('audio', new File([audioBlob], `recording.${ext}`, { type: mimeType }))
        formData.append('language', language)

        const res = await fetch('/api/transcribe', { method: 'POST', headers, body: formData })
        if (!res.ok) {
          const { error } = await res.json()
          throw new Error(error ?? `转录失败 (${res.status})`)
        }
        const data = await res.json()
        transcript = data.transcript
      } catch (err) {
        setStatus('error')
        setErrorMessage(err instanceof Error ? err.message : '转录失败，请重试。')
        return
      }

      // Step 2: Score
      setStatus('scoring')
      try {
        const res = await fetch('/api/score', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript,
            exerciseId,
            language,
            durationSeconds: Math.round(durationSeconds),
          }),
        })
        if (!res.ok) {
          const { error } = await res.json()
          throw new Error(error ?? `评分失败 (${res.status})`)
        }
        const data = await res.json()
        setFeedback(data.feedback)
        setSessionId(data.sessionId)
        setStatus('done')
      } catch (err) {
        setStatus('error')
        setErrorMessage(err instanceof Error ? err.message : 'AI 评分失败，请重试。')
      }
    },
    [],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setFeedback(null)
    setSessionId(null)
    setErrorMessage(null)
  }, [])

  return { status, feedback, sessionId, errorMessage, submit, reset }
}
