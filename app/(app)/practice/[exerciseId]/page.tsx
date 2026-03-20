import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { AudioRecorder } from '@/components/recorder/AudioRecorder'
import { LevelBadge } from '@/components/exercise/LevelBadge'
import type { Exercise } from '@/types'

interface PageProps {
  params: Promise<{ exerciseId: string }>
}

export default async function ExercisePage({ params }: PageProps) {
  const { exerciseId } = await params
  const supabase = await createClient()

  const { data: exercise } = await supabase
    .from('exercises')
    .select('*')
    .eq('id', exerciseId)
    .eq('is_active', true)
    .single()

  if (!exercise) notFound()

  return (
    <div className="mx-auto max-w-md px-4 pt-6 pb-4 space-y-4">
      {/* Back + header */}
      <div className="flex items-center gap-3">
        <Link
          href="/practice"
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-muted transition-colors"
          aria-label="返回"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <div className="flex items-center gap-2">
          <LevelBadge level={(exercise as Exercise).level as 1 | 2 | 3 | 4 | 5} />
          <span className="text-xs text-muted-foreground">
            {exercise.language === 'zh' ? '中文' : 'English'}
          </span>
        </div>
      </div>

      {/* Practice flow */}
      <AudioRecorder exercise={exercise as Exercise} />
    </div>
  )
}
