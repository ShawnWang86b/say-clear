import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Fetch streak data for today and calculate current streak
  const { data: streakRows } = await supabase
    .from('streaks')
    .select('date, session_count, best_score')
    .eq('user_id', user!.id)
    .order('date', { ascending: false })
    .limit(60)

  const today = new Date().toISOString().slice(0, 10)
  const todayStreak = streakRows?.find((r) => r.date === today)

  // Calculate consecutive streak days
  let streakDays = 0
  if (streakRows && streakRows.length > 0) {
    const dateSet = new Set(streakRows.map((r) => r.date))
    const cursor = new Date()
    // If no practice today, streak may have ended yesterday
    if (!dateSet.has(today)) cursor.setDate(cursor.getDate() - 1)
    while (dateSet.has(cursor.toISOString().slice(0, 10))) {
      streakDays++
      cursor.setDate(cursor.getDate() - 1)
    }
  }

  // Recent sessions
  const { data: recentSessions } = await supabase
    .from('sessions')
    .select('id, score, language, level, created_at')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(5)

  const displayName =
    (user?.user_metadata?.full_name as string | undefined)?.split(' ')[0] ?? '你'

  return (
    <div className="mx-auto max-w-md px-4 pt-8 pb-4 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">你好，{displayName}</p>
        <h1 className="text-2xl font-bold">讲清楚</h1>
      </div>

      {/* Streak card */}
      <div className="rounded-2xl border bg-card p-5 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">连续练习</p>
          <p className="text-4xl font-bold tabular-nums">{streakDays}</p>
          <p className="text-xs text-muted-foreground">天</p>
        </div>
        <div className="text-5xl">🔥</div>
      </div>

      {/* Today's progress */}
      <div className="rounded-2xl border bg-card p-5 space-y-2">
        <p className="text-xs text-muted-foreground uppercase tracking-wide">今日练习</p>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold tabular-nums">
            {todayStreak?.session_count ?? 0}
          </span>
          <span className="text-sm text-muted-foreground">次</span>
          {todayStreak?.best_score != null && (
            <span className="ml-auto text-sm text-muted-foreground">
              最高 <strong className="text-foreground">{todayStreak.best_score}</strong> 分
            </span>
          )}
        </div>
      </div>

      {/* CTA */}
      <Link
        href="/practice"
        className="flex h-14 w-full items-center justify-center rounded-2xl bg-primary text-base font-medium text-primary-foreground transition-opacity hover:opacity-90 active:opacity-80"
      >
        开始练习 →
      </Link>

      {/* Recent sessions */}
      {recentSessions && recentSessions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">最近记录</p>
          <div className="rounded-2xl border bg-card divide-y">
            {recentSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2 text-sm">
                  <span>{s.language === 'zh' ? '🇨🇳' : '🇺🇸'}</span>
                  <span className="text-muted-foreground">Lv.{s.level}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(s.created_at).toLocaleDateString('zh-CN', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">
                  {s.score ?? '—'}
                </span>
              </div>
            ))}
          </div>
          <div className="text-center">
            <Link href="/history" className="text-xs text-primary hover:underline">
              查看全部历史 →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
