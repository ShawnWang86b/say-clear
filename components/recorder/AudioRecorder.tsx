'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { ExercisePlayer } from '@/components/exercise/ExercisePlayer'
import { ScoreCard } from '@/components/exercise/ScoreCard'
import { RecordButton } from './RecordButton'
import { useRecorder } from '@/hooks/useRecorder'
import { usePracticeSession } from '@/hooks/usePracticeSession'
import type { Exercise } from '@/types'

interface AudioRecorderProps {
  exercise: Exercise
}

export function AudioRecorder({ exercise }: AudioRecorderProps) {
  const maxDuration = exercise.target_summary_seconds * 3

  const recorder = useRecorder(maxDuration)
  const session = usePracticeSession()

  // When a blob is ready, submit it for transcription + scoring
  useEffect(() => {
    if (recorder.state === 'processing' && recorder.audioBlob) {
      session.submit({
        audioBlob: recorder.audioBlob,
        mimeType: recorder.mimeType,
        durationSeconds: recorder.durationSeconds,
        exerciseId: exercise.id,
        language: exercise.language,
      })
    }
  }, [recorder.state]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleReset() {
    recorder.reset()
    session.reset()
  }

  const showPlayer = session.status === 'idle' && recorder.state !== 'done'
  const showRecorder =
    session.status === 'idle' &&
    (recorder.state === 'idle' ||
      recorder.state === 'ready' ||
      recorder.state === 'recording' ||
      recorder.state === 'error')
  const isProcessing =
    recorder.state === 'processing' ||
    session.status === 'transcribing' ||
    session.status === 'scoring'
  const isDone = session.status === 'done' && session.feedback

  return (
    <div className="space-y-4">
      {/* Exercise audio player */}
      {showPlayer && (
        <ExercisePlayer
          exercise={exercise}
          onReady={() => {/* player sets ready state via callback */}}
        />
      )}

      {/* Recording section */}
      {showRecorder && (
        <div className="rounded-2xl border bg-card p-6 flex flex-col items-center gap-2">
          <p className="text-sm font-medium text-center mb-2">
            目标时长：{exercise.target_summary_seconds} 秒
          </p>
          <RecordButton
            state={recorder.state}
            durationSeconds={recorder.durationSeconds}
            maxDurationSeconds={maxDuration}
            onStart={recorder.startRecording}
            onStop={recorder.stopRecording}
          />
          {recorder.errorMessage && (
            <p className="text-sm text-destructive text-center mt-2">{recorder.errorMessage}</p>
          )}
        </div>
      )}

      {/* Processing state */}
      {isProcessing && (
        <div className="rounded-2xl border bg-card p-8 flex flex-col items-center gap-3">
          <Spinner />
          <p className="text-sm text-muted-foreground">
            {session.status === 'transcribing' ? '正在转录语音…' : '正在评分…'}
          </p>
        </div>
      )}

      {/* Error from session */}
      {session.status === 'error' && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
          <p className="text-sm text-destructive">{session.errorMessage}</p>
          <Button variant="outline" size="sm" onClick={handleReset} className="w-full">
            重试
          </Button>
        </div>
      )}

      {/* Score card */}
      {isDone && session.feedback && (
        <>
          <ScoreCard
            feedback={session.feedback}
            durationSeconds={recorder.durationSeconds}
          />
          <Button variant="outline" className="w-full" onClick={handleReset}>
            再练一次
          </Button>
        </>
      )}
    </div>
  )
}

function Spinner() {
  return (
    <svg
      className="h-8 w-8 animate-spin text-primary"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  )
}
