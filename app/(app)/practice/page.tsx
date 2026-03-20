import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { LevelBadge } from '@/components/exercise/LevelBadge'
import type { Exercise } from '@/types'

export default async function PracticePage() {
  const supabase = await createClient()

  const { data: exercises } = await supabase
    .from('exercises')
    .select('id, language, level, title, duration_seconds, target_summary_seconds')
    .eq('is_active', true)
    .order('level', { ascending: true })
    .order('language', { ascending: true })

  const zhExercises = exercises?.filter((e) => e.language === 'zh') ?? []
  const enExercises = exercises?.filter((e) => e.language === 'en') ?? []

  return (
    <div className="mx-auto max-w-md px-4 pt-8 pb-4 space-y-6">
      <h1 className="text-2xl font-bold">选择练习</h1>

      {exercises?.length === 0 && (
        <div className="rounded-2xl border bg-muted/50 p-8 text-center space-y-2">
          <p className="text-muted-foreground text-sm">还没有练习内容</p>
          <p className="text-xs text-muted-foreground">在 Supabase 的 exercises 表插入练习后就能看到</p>
        </div>
      )}

      {zhExercises.length > 0 && (
        <ExerciseSection title="🇨🇳 中文练习" exercises={zhExercises as Exercise[]} />
      )}

      {enExercises.length > 0 && (
        <ExerciseSection title="🇺🇸 English" exercises={enExercises as Exercise[]} />
      )}
    </div>
  )
}

function ExerciseSection({ title, exercises }: { title: string; exercises: Exercise[] }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <div className="rounded-2xl border bg-card divide-y">
        {exercises.map((ex) => (
          <Link
            key={ex.id}
            href={`/practice/${ex.id}`}
            className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors active:bg-muted/60"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <LevelBadge level={ex.level as 1 | 2 | 3 | 4 | 5} />
              </div>
              <p className="text-sm font-medium leading-snug truncate pr-2">{ex.title}</p>
              <p className="text-xs text-muted-foreground">
                音频 {ex.duration_seconds}s · 目标总结 {ex.target_summary_seconds}s
              </p>
            </div>
            <ChevronRight />
          </Link>
        ))}
      </div>
    </div>
  )
}

function ChevronRight() {
  return (
    <svg
      className="h-4 w-4 shrink-0 text-muted-foreground"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
    </svg>
  )
}
