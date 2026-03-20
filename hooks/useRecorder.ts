'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState =
  | 'idle'
  | 'requesting-permission'
  | 'ready'
  | 'recording'
  | 'processing'
  | 'done'
  | 'error'

export interface RecorderResult {
  state: RecorderState
  errorMessage: string | null
  durationSeconds: number
  audioBlob: Blob | null
  mimeType: string
  startRecording: () => void
  stopRecording: () => void
  reset: () => void
  analyserNode: AnalyserNode | null
}

const MIN_DURATION_S = 3
const SILENCE_THRESHOLD = 0.01
const SILENCE_DURATION_MS = 2500

function getMimeType(): string {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
  for (const type of types) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type
    }
  }
  return 'audio/webm'
}

export function useRecorder(maxDurationSeconds?: number): RecorderResult {
  const [state, setState] = useState<RecorderState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [durationSeconds, setDurationSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const startTimeRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mimeTypeRef = useRef<string>(getMimeType())

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    setAnalyserNode(null)
  }, [])

  useEffect(() => () => cleanup(), [cleanup])

  const startRecording = useCallback(async () => {
    if (state !== 'idle' && state !== 'ready') return

    setState('requesting-permission')
    setErrorMessage(null)

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setState('error')
      setErrorMessage('麦克风权限被拒绝，请在浏览器设置中允许访问麦克风。')
      return
    }

    streamRef.current = stream

    // Set up Web Audio API for waveform + silence detection
    const audioContext = new AudioContext()
    audioContextRef.current = audioContext
    const source = audioContext.createMediaStreamSource(stream)
    const analyser = audioContext.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    setAnalyserNode(analyser)

    // Silence detection
    const dataArray = new Float32Array(analyser.fftSize)
    let silenceStart: number | null = null

    function checkSilence() {
      analyser.getFloatTimeDomainData(dataArray)
      const rms = Math.sqrt(dataArray.reduce((sum, v) => sum + v * v, 0) / dataArray.length)
      if (rms < SILENCE_THRESHOLD) {
        if (silenceStart === null) silenceStart = Date.now()
        else if (Date.now() - silenceStart > SILENCE_DURATION_MS) {
          const elapsed = (Date.now() - startTimeRef.current) / 1000
          if (elapsed >= MIN_DURATION_S) stopRecordingInternal()
          return
        }
      } else {
        silenceStart = null
      }
      silenceTimerRef.current = setTimeout(checkSilence, 100)
    }

    // Set up MediaRecorder
    const mimeType = mimeTypeRef.current
    const recorder = new MediaRecorder(stream, { mimeType })
    mediaRecorderRef.current = recorder
    chunksRef.current = []

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType })
      setAudioBlob(blob)
      setState('processing')
      cleanup()
    }

    recorder.start(250)
    startTimeRef.current = Date.now()
    setState('recording')
    setDurationSeconds(0)

    // Duration timer
    timerRef.current = setInterval(() => {
      const elapsed = (Date.now() - startTimeRef.current) / 1000
      setDurationSeconds(elapsed)
      if (maxDurationSeconds && elapsed >= maxDurationSeconds) {
        stopRecordingInternal()
      }
    }, 200)

    checkSilence()
  }, [state, cleanup, maxDurationSeconds]) // eslint-disable-line react-hooks/exhaustive-deps

  function stopRecordingInternal() {
    if (timerRef.current) clearInterval(timerRef.current)
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)

    const elapsed = (Date.now() - startTimeRef.current) / 1000
    if (elapsed < MIN_DURATION_S) {
      mediaRecorderRef.current?.stop()
      cleanup()
      setState('error')
      setErrorMessage(`录音太短（至少 ${MIN_DURATION_S} 秒），请重试。`)
      return
    }

    setDurationSeconds(elapsed)
    mediaRecorderRef.current?.stop()
  }

  const stopRecording = useCallback(() => {
    if (state !== 'recording') return
    stopRecordingInternal()
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(() => {
    cleanup()
    setState('idle')
    setErrorMessage(null)
    setDurationSeconds(0)
    setAudioBlob(null)
    mediaRecorderRef.current = null
    chunksRef.current = []
  }, [cleanup])

  return {
    state,
    errorMessage,
    durationSeconds,
    audioBlob,
    mimeType: mimeTypeRef.current,
    startRecording,
    stopRecording,
    reset,
    analyserNode,
  }
}
