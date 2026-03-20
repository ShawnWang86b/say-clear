export type Language = 'zh' | 'en'
export type Plan = 'free' | 'pro'
export type SubscriptionStatus = 'active' | 'canceled' | null

export interface User {
  id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  plan: Plan
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  subscription_status: SubscriptionStatus
  plan_expires_at: string | null
  created_at: string
}

export interface Exercise {
  id: string
  language: Language
  level: 1 | 2 | 3 | 4 | 5
  title: string
  content: string
  audio_url: string
  duration_seconds: number
  target_summary_seconds: number
  is_active: boolean
  created_at: string
}

export interface DimensionScore {
  score: number
  comment: string
}

export interface SessionFeedback {
  score: number
  summary: string
  dimensions: {
    completeness: DimensionScore
    logic: DimensionScore
    conciseness: DimensionScore
    timing: DimensionScore
  }
  highlights: string[]
  improvements: string[]
}

export interface Session {
  id: string
  user_id: string
  exercise_id: string
  language: Language
  level: number
  transcript: string | null
  audio_url: string | null
  score: number | null
  feedback: SessionFeedback | null
  duration_seconds: number | null
  created_at: string
}

export interface Streak {
  id: string
  user_id: string
  date: string
  session_count: number
  best_score: number | null
}
