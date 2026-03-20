import { createClient } from '@/lib/supabase/server'

export default async function ProgressPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: sessions } = await supabase
    .from('sessions')
    .select('score, created_at')
    .eq('user_id', user!.id)
    .not('score', 'is', null)
    .order('created_at', { ascending: false })
    .limit(30)

  const { data: streaks } = await supabase
    .from('streaks')
    .select('date, session_count, best_score')
    .eq('user_id', user!.id)
    .order('date', { ascending: false })
    .limit(30)

  const totalSessions = sessions?.length ?? 0
  const avgScore =
    totalSessions > 0
      ? Math.round((sessions ?? []).reduce((s, r) => s + (r.score ?? 0), 0) / totalSessions)
      : null
  const bestScore = sessions ? Math.max(...sessions.map((s) => s.score ?? 0)) : null

  return (
    <div className="mx-auto max-w-md px-4 pt-8 pb-4 space-y-6">
      <h1 className="text-2xl font-bold">进度</h1>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '练习次数', value: totalSessions },
          { label: '平均分', value: avgScore ?? '—' },
          { label: '最高分', value: bestScore && bestScore > 0 ? bestScore : '—' },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-2xl border bg-card p-3 text-center space-y-1">
            <p className="text-2xl font-bold tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {/* Streak calendar */}
      {streaks && streaks.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">最近 30 天</p>
          <div className="rounded-2xl border bg-card p-4">
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 30 }, (_, i) => {
                const d = new Date()
                d.setDate(d.getDate() - (29 - i))
                const dateStr = d.toISOString().slice(0, 10)
                const streak = streaks.find((s) => s.date === dateStr)
                return (
                  <div
                    key={dateStr}
                    title={dateStr}
                    className={`h-5 w-5 rounded-sm ${
                      streak && streak.session_count > 0
                        ? 'bg-primary'
                        : 'bg-muted'
                    }`}
                  />
                )
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">每格 = 1 天，深色 = 有练习</p>
          </div>
        </div>
      )}

      {totalSessions === 0 && (
        <div className="rounded-2xl border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground text-sm">还没有练习数据</p>
        </div>
      )}
    </div>
  )
}
