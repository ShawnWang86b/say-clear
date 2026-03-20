import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import type { SessionFeedback } from '@/types'

interface ScoreCardProps {
  feedback: SessionFeedback
  durationSeconds: number
}

const dimensionLabels: Record<string, { label: string; description: string }> = {
  completeness: { label: '完整性', description: '关键信息覆盖' },
  logic: { label: '逻辑性', description: '结构清晰度' },
  conciseness: { label: '简洁性', description: '冗余表达控制' },
  timing: { label: '时长控制', description: '长度适配度' },
}

function scoreColor(score: number, max: number) {
  const pct = score / max
  if (pct >= 0.8) return 'text-emerald-600'
  if (pct >= 0.6) return 'text-amber-600'
  return 'text-rose-600'
}

export function ScoreCard({ feedback, durationSeconds }: ScoreCardProps) {
  return (
    <div className="space-y-4">
      {/* Total score */}
      <div className="rounded-2xl border bg-card p-5 text-center space-y-1">
        <p className="text-xs text-muted-foreground uppercase tracking-widest">总分</p>
        <p className={cn('text-6xl font-bold tabular-nums', scoreColor(feedback.score, 100))}>
          {feedback.score}
        </p>
        <p className="text-xs text-muted-foreground">
          用时 {Math.round(durationSeconds)} 秒
        </p>
      </div>

      {/* Summary */}
      <div className="rounded-2xl border bg-card p-4">
        <p className="text-sm leading-relaxed text-foreground">{feedback.summary}</p>
      </div>

      {/* Dimensions */}
      <div className="rounded-2xl border bg-card divide-y">
        {Object.entries(feedback.dimensions).map(([key, dim]) => (
          <div key={key} className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-medium">{dimensionLabels[key]?.label ?? key}</span>
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {dimensionLabels[key]?.description}
                </span>
              </div>
              <span className={cn('text-sm font-bold tabular-nums', scoreColor(dim.score, 25))}>
                {dim.score}<span className="text-xs font-normal text-muted-foreground">/25</span>
              </span>
            </div>
            <Progress value={(dim.score / 25) * 100} className="h-1.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">{dim.comment}</p>
          </div>
        ))}
      </div>

      {/* Highlights */}
      {feedback.highlights.length > 0 && (
        <div className="rounded-2xl border bg-emerald-50 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">做得好</p>
          <ul className="space-y-1.5">
            {feedback.highlights.map((h, i) => (
              <li key={i} className="flex gap-2 text-sm text-emerald-800">
                <span className="mt-0.5 shrink-0">✓</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Improvements */}
      {feedback.improvements.length > 0 && (
        <div className="rounded-2xl border bg-amber-50 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">可以改进</p>
          <ul className="space-y-1.5">
            {feedback.improvements.map((imp, i) => (
              <li key={i} className="flex gap-2 text-sm text-amber-800">
                <span className="mt-0.5 shrink-0">→</span>
                <span>{imp}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
