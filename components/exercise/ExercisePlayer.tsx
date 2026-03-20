'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { LevelBadge } from './LevelBadge'
import type { Exercise } from '@/types'

interface ExercisePlayerProps {
  exercise: Exercise
  onReady?: () => void
}

export function ExercisePlayer({ exercise, onReady }: ExercisePlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [ended, setEnded] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
      setProgress((audio.currentTime / audio.duration) * 100)
    }
    const onEnded = () => {
      setPlaying(false)
      setEnded(true)
      onReady?.()
    }
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)

    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
    }
  }, [onReady])

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) audio.pause()
    else audio.play()
  }

  function formatTime(s: number) {
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  return (
    <div className="rounded-2xl border bg-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <LevelBadge level={exercise.level as 1 | 2 | 3 | 4 | 5} />
            <span className="text-xs text-muted-foreground uppercase tracking-wide">
              {exercise.language === 'zh' ? '中文' : 'English'}
            </span>
          </div>
          <h2 className="font-semibold text-base leading-snug">{exercise.title}</h2>
        </div>
      </div>

      {/* Audio controls */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition active:scale-95"
            aria-label={playing ? '暂停' : '播放'}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div className="flex-1 space-y-1">
            <Progress value={progress} className="h-1.5" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(exercise.duration_seconds)}</span>
            </div>
          </div>
        </div>
      </div>

      <audio ref={audioRef} src={exercise.audio_url} preload="metadata" />

      {ended && (
        <p className="text-center text-sm text-muted-foreground">
          听完了 — 现在用自己的话总结一下 ↓
        </p>
      )}

      {!ended && (
        <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => { onReady?.() }}>
          跳过，直接录音
        </Button>
      )}
    </div>
  )
}

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="5,3 19,12 5,21" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="4" width="4" height="16" />
      <rect x="14" y="4" width="4" height="16" />
    </svg>
  )
}
