import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { scoreSummary } from '@/lib/deepseek'
import type { Language } from '@/types'

const RequestSchema = z.object({
  transcript: z.string().min(1),
  exerciseId: z.string().uuid(),
  language: z.enum(['zh', 'en']),
  durationSeconds: z.number().positive(),
  audioUrl: z.string().url().optional(),
})

export async function POST(request: NextRequest) {
  // Auth check
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Parse + validate body
  let body: z.infer<typeof RequestSchema>
  try {
    body = RequestSchema.parse(await request.json())
  } catch (err) {
    return NextResponse.json({ error: 'Invalid request body', detail: err }, { status: 400 })
  }

  const { transcript, exerciseId, language, durationSeconds, audioUrl } = body

  // Fetch exercise (validates it exists and is active)
  const { data: exercise, error: exerciseError } = await supabase
    .from('exercises')
    .select('id, content, level, target_summary_seconds')
    .eq('id', exerciseId)
    .eq('is_active', true)
    .single()

  if (exerciseError || !exercise) {
    return NextResponse.json({ error: 'Exercise not found' }, { status: 404 })
  }

  // Score with DeepSeek
  let feedback
  try {
    feedback = await scoreSummary({
      exerciseContent: exercise.content,
      transcript,
      durationSeconds,
      targetDurationSeconds: exercise.target_summary_seconds,
      language: language as Language,
    })
  } catch (err) {
    console.error('[score] DeepSeek error:', err)
    return NextResponse.json(
      { error: 'Scoring failed', detail: String(err) },
      { status: 500 },
    )
  }

  // Persist session + upsert streak using admin client (bypasses RLS for writes)
  const admin = createAdminClient()

  const { data: session, error: sessionError } = await admin
    .from('sessions')
    .insert({
      user_id: user.id,
      exercise_id: exerciseId,
      language,
      level: exercise.level,
      transcript,
      audio_url: audioUrl ?? null,
      score: feedback.score,
      feedback,
      duration_seconds: Math.round(durationSeconds),
    })
    .select('id')
    .single()

  if (sessionError || !session) {
    console.error('[score] Session insert error:', sessionError)
    return NextResponse.json({ error: 'Failed to save session' }, { status: 500 })
  }

  // Upsert today's streak row (in user's local date, passed as timezone offset)
  const today = new Date().toISOString().slice(0, 10) // UTC date fallback
  await admin.from('streaks').upsert(
    {
      user_id: user.id,
      date: today,
      session_count: 1,
      best_score: feedback.score,
    },
    {
      onConflict: 'user_id,date',
      ignoreDuplicates: false,
    },
  )

  // For upsert to increment session_count and track best_score correctly, use RPC
  // The simple upsert above works for Phase 1; replace with a Postgres function in Phase 2
  // if you need accurate session_count increments.

  return NextResponse.json({ feedback, sessionId: session.id })
}
