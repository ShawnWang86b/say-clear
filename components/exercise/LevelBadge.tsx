import { cn } from '@/lib/utils'

const levelConfig = {
  1: { label: 'Lv.1', color: 'bg-emerald-100 text-emerald-700' },
  2: { label: 'Lv.2', color: 'bg-sky-100 text-sky-700' },
  3: { label: 'Lv.3', color: 'bg-violet-100 text-violet-700' },
  4: { label: 'Lv.4', color: 'bg-amber-100 text-amber-700' },
  5: { label: 'Lv.5', color: 'bg-rose-100 text-rose-700' },
} as const

interface LevelBadgeProps {
  level: 1 | 2 | 3 | 4 | 5
  className?: string
}

export function LevelBadge({ level, className }: LevelBadgeProps) {
  const config = levelConfig[level]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
        config.color,
        className,
      )}
    >
      {config.label}
    </span>
  )
}
