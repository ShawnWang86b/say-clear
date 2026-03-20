import { createClient } from '@/lib/supabase/server'
import { LevelBadge } from '@/components/exercise/LevelBadge'

export default async function HistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: sessions } = await supabase
    .from('sessions')
    .select('id, score, language, level, duration_seconds, created_at, exercises(title)')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <div className="mx-auto max-w-md px-4 pt-8 pb-4 space-y-4">
      <h1 className="text-2xl font-bold">练习历史</h1>

      {(!sessions || sessions.length === 0) && (
        <div className="rounded-2xl border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground text-sm">还没有练习记录</p>
        </div>
      )}

      {sessions && sessions.length > 0 && (
        <div className="rounded-2xl border bg-card divide-y">
          {sessions.map((s) => {
            const ex = (Array.isArray(s.exercises) ? s.exercises[0] : s.exercises) as { title: string } | null
            return (
              <div key={s.id} className="flex items-center justify-between px-4 py-3.5">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <LevelBadge level={s.level as 1 | 2 | 3 | 4 | 5} />
                    <span className="text-xs text-muted-foreground">
                      {s.language === 'zh' ? '中文' : 'EN'}
                    </span>
                  </div>
                  {ex && <p className="text-sm truncate pr-2">{ex.title}</p>}
                  <p className="text-xs text-muted-foreground">
                    {new Date(s.created_at).toLocaleString('zh-CN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {s.duration_seconds && ` · ${s.duration_seconds}s`}
                  </p>
                </div>
                <span className="text-lg font-bold tabular-nums shrink-0">
                  {s.score ?? '—'}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
