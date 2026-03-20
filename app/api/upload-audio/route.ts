import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { uploadToR2, sessionAudioKey } from '@/lib/r2'

export async function POST(request: NextRequest) {
  // Auth check
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 })
  }

  const audioFile = formData.get('audio') as File | null
  const sessionId = formData.get('sessionId') as string | null

  if (!audioFile) {
    return NextResponse.json({ error: 'Audio file required' }, { status: 400 })
  }
  if (!sessionId) {
    return NextResponse.json({ error: 'sessionId required' }, { status: 400 })
  }

  const mimeType = audioFile.type || 'audio/webm'
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
  const key = sessionAudioKey(user.id, sessionId, ext)

  let audioUrl: string
  try {
    const buffer = await audioFile.arrayBuffer()
    audioUrl = await uploadToR2(key, buffer, mimeType)
  } catch (err) {
    console.error('[upload-audio] R2 error:', err)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }

  return NextResponse.json({ audioUrl })
}
