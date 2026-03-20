import type { User } from '@/types'

export function canPractice(_user: User): boolean {
  // Phase 1: always open — no restrictions
  return true

  // Phase 3 implementation:
  // if (isPro(user)) return true
  // const count = await getTodaySessionCount(user.id)
  // return count < Number(process.env.FREE_DAILY_SESSION_LIMIT ?? 5)
}

export function isPro(_user: User): boolean {
  // Phase 1: always false
  return false

  // Phase 3:
  // return (
  //   user.plan === 'pro' &&
  //   user.subscription_status === 'active' &&
  //   new Date(user.plan_expires_at!) > new Date()
  // )
}
