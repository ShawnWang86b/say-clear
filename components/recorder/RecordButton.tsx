'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { RecorderState } from '@/hooks/useRecorder'

interface RecordButtonProps {
  state: RecorderState
  durationSeconds: number
  maxDurationSeconds?: number
  onStart: () => void
  onStop: () => void
}

export function RecordButton({
  state,
  durationSeconds,
  maxDurationSeconds,
  onStart,
  onStop,
}: RecordButtonProps) {
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isRecording = state === 'recording'

  // Prevent accidental tap — require 150ms hold to start
  function handlePointerDown() {
    if (state !== 'idle' && state !== 'ready') return
    pressTimerRef.current = setTimeout(() => {
      onStart()
    }, 150)
  }

  function handlePointerUp() {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current)
      pressTimerRef.current = null
    }
    if (isRecording) onStop()
  }

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (pressTimerRef.current) clearTimeout(pressTimerRef.current)
    }
  }, [])

  function formatDuration(s: number) {
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const progress =
    isRecording && maxDurationSeconds ? (durationSeconds / maxDurationSeconds) * 100 : 0

  const canPress = state === 'idle' || state === 'ready'

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      {/* Timer */}
      <div className="h-6 text-sm font-mono text-muted-foreground tabular-nums">
        {isRecording && formatDuration(durationSeconds)}
      </div>

      {/* Button */}
      <div className="relative">
        {/* Pulsing ring when recording */}
        {isRecording && (
          <span className="absolute inset-0 rounded-full animate-ping bg-rose-400/30" />
        )}

        {/* Progress ring */}
        {isRecording && maxDurationSeconds && (
          <svg
            className="absolute inset-0 -rotate-90"
            width="88"
            height="88"
            viewBox="0 0 88 88"
          >
            <circle
              cx="44"
              cy="44"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="text-rose-200"
            />
            <circle
              cx="44"
              cy="44"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray={`${2 * Math.PI * 40}`}
              strokeDashoffset={`${2 * Math.PI * 40 * (1 - progress / 100)}`}
              className="text-rose-500 transition-all duration-200"
            />
          </svg>
        )}

        <button
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          disabled={!canPress && !isRecording}
          className={cn(
            'relative flex h-[88px] w-[88px] items-center justify-center rounded-full shadow-lg transition-all duration-150',
            isRecording
              ? 'bg-rose-500 scale-110 shadow-rose-200'
              : canPress
              ? 'bg-primary active:scale-95 hover:opacity-90'
              : 'bg-muted cursor-not-allowed',
          )}
          aria-label={isRecording ? '松开停止录音' : '按住开始录音'}
        >
          {isRecording ? <StopIcon /> : <MicIcon />}
        </button>
      </div>

      {/* Hint */}
      <p className="text-xs text-muted-foreground">
        {isRecording ? '松开停止' : canPress ? '按住录音' : ''}
      </p>
    </div>
  )
}

function MicIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  )
}
