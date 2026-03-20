# 讲清楚 / SayClear — Technical Specification

**Version 1.0 · March 2026**

A PWA for training spoken summarisation and logical expression — Chinese & English

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture](#3-system-architecture)
4. [Database Schema](#4-database-schema)
5. [API Routes](#5-api-routes)
6. [AI Scoring System](#6-ai-scoring-system)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Content Library](#8-content-library)
9. [Permissions & Monetisation](#9-permissions--monetisation)
10. [PWA Configuration](#10-pwa-configuration)
11. [Build Order](#11-build-order)
12. [Environment Variables](#12-environment-variables)
13. [Known Gotchas & Decisions](#13-known-gotchas--decisions)

---

## 1. Product Overview

讲清楚 / SayClear solves a universal problem: people who think clearly but struggle to express themselves coherently out loud. The app trains the cognitive gap between internal thought and spoken output through deliberate, AI-scored summarisation practice.

### 1.1 Core User Problem

- Users think clearly but speak in circles — repetitive, unfocused, lacking structure
- Existing products train pronunciation and vocabulary, not logical expression
- No feedback loop exists to improve spoken summarisation specifically
- Lack of confidence compounds over time without a structured practice system

### 1.2 Solution

Users listen to audio prompts (news, stories, podcasts, lectures) and record their spoken summary. AI transcribes the recording, scores it across four dimensions, and provides specific, actionable feedback. Progressive difficulty levels from 30-second news clips to 3-minute complex narratives build confidence systematically.

### 1.3 Target Users

| Segment | Language Mode | Core Need |
|---|---|---|
| Overseas Chinese (AU/US/CA) | Chinese | Maintain professional Chinese expression |
| International students | Chinese + English | Academic and professional presentation skills |
| Non-native English speakers | English | Clear workplace communication |
| Professionals preparing talks | Both | Structured verbal delivery |

### 1.4 Phase Roadmap

| Phase | Scope | Criteria to Advance |
|---|---|---|
| Phase 1 — Solo | Developer only. Core loop works, scoring prompt tuned, content library seeded. | Daily personal use for 4+ weeks, scoring feels accurate |
| Phase 2 — Beta | Open to 20–50 users via 小红书. Auth, history, streak tracking live. | Day-7 retention > 40%, qualitative feedback positive |
| Phase 3 — Public | Stripe subscriptions, free tier limits, App Store submission if warranted. | Stable MAU, willing-to-pay signal confirmed |
| Phase 4 — Expand | English content library depth, native iOS/Android if warranted. | Revenue covers infrastructure + API costs |

---

## 2. Technology Stack

### 2.1 Stack Overview

| Layer | Technology | Rationale |
|---|---|---|
| Framework | Next.js 14+ (App Router) | PWA support, API Routes as backend, Vercel-native, TypeScript first |
| Language | TypeScript | Type safety across full stack, shared types between client and server |
| Styling | Tailwind CSS + shadcn/ui | Utility-first, mobile-optimised, consistent component system |
| Database + Auth | Supabase (PostgreSQL) | Auth, RLS, realtime in one platform. Free tier viable for Phase 1–2 |
| File Storage | Cloudflare R2 | Near-zero egress cost. 10GB free. Audio files grow fast — keep out of Supabase |
| STT | OpenAI Whisper API | Best-in-class multilingual accuracy. $0.006/min. No server required |
| AI Scoring | DeepSeek API (v3.2) | OpenAI-compatible. ~20x cheaper than Claude for this task. Strong Chinese reasoning |
| Payments | Stripe (Phase 3) | Supports AUD, CNY via Alipay/WeChat Pay, global cards |
| Deployment | Vercel + Supabase | Zero-config CI/CD for Next.js. Free Hobby tier covers Phase 1–2 |
| PWA | @serwist/next | Add-to-homescreen, offline shell, works on iOS Safari 14.5+ and all Android. `next-pwa` has poor App Router support and is unmaintained — use this actively maintained fork instead |

### 2.2 API Cost Model

Cost per practice session (one audio prompt + one user recording):

| Component | Unit Price | Cost per Session | Notes |
|---|---|---|---|
| Whisper STT | $0.006 / min | ~$0.0005 | 45s avg recording = 0.75 min |
| DeepSeek Scoring | $0.28 / M input tokens | ~$0.0004 | ~800 input + 400 output tokens |
| TTS (exercise audio) | Pre-generated | $0.00 | Generate once, store on R2, serve forever |
| Cloudflare R2 | $0.015 / GB stored | ~$0.00002 | ~500KB per recording |
| **Total per session** | | **≈ $0.001** | ¥0.007 — negligible at Phase 1–2 scale |

> **Cost optimisation:** TTS audio for the exercise library is pre-generated in batch and served from R2. Only dynamic content (user recordings + AI scoring) incurs per-call API costs.

---

## 3. System Architecture

### 3.1 Request Flow — Practice Session

```
User opens exercise
  → Next.js page fetches exercise from Supabase (exercises table)
  → Audio served from Cloudflare R2 CDN

User records summary
  → Browser MediaRecorder API captures audio (WebM on Android, MP4 on iOS)
  → On stop: POST /api/transcribe { audioBlob, language }
    → Server forwards blob to Whisper API
    → Returns { transcript: string }

  → POST /api/score { transcript, exerciseId, language, durationSeconds }
    → Server calls DeepSeek with scoring prompt
    → Parses JSON response into SessionFeedback shape
    → Saves session record to Supabase
    → Upserts today's streak row
    → Returns { feedback: SessionFeedback, sessionId: string }

  → Client renders ScoreCard with dimension scores + suggestions
```

### 3.2 Infrastructure Layers

| Zone | Components | Communication |
|---|---|---|
| Client (Browser / PWA) | Next.js React UI, MediaRecorder, Service Worker | HTTPS to Vercel Edge |
| Vercel Edge (CDN) | Static assets, PWA shell, Next.js pages | Proxies API calls to serverless functions |
| Next.js API Routes (Serverless) | /api/transcribe, /api/score, /api/upload-audio | Calls Whisper, DeepSeek, R2, Supabase |
| Supabase (Managed PostgreSQL) | users, sessions, streaks, exercises + Auth | Postgres protocol, RLS enforced |
| Cloudflare R2 | Exercise audio files, user recordings | S3-compatible API + public CDN URLs |
| OpenAI Whisper | Speech-to-text inference | REST API, audio file upload |
| DeepSeek API | AI scoring + feedback generation | OpenAI-compatible REST, JSON response |

### 3.3 Security Model

- All API routes validate Supabase JWT before processing
- API keys (Whisper, DeepSeek, R2) are server-side only — never in client bundle
- Supabase Row Level Security (RLS) ensures users can only read/write their own data
- Rate limiting: 10 requests/minute per user on scoring endpoints
- Audio files on R2 use path-based isolation: `sessions/{userId}/{sessionId}.webm`
- Stripe webhooks verified via `Stripe-Signature` header (Phase 3)

---

## 4. Database Schema

### 4.1 users

```sql
create table public.users (
  id                      uuid references auth.users(id) primary key,
  email                   text unique not null,
  display_name            text,
  avatar_url              text,

  -- plan
  plan                    text not null default 'free',  -- 'free' | 'pro'

  -- stripe (Phase 3 — leave null until needed)
  stripe_customer_id      text,
  stripe_subscription_id  text,
  subscription_status     text,   -- 'active' | 'canceled' | null
  plan_expires_at         timestamptz,

  created_at              timestamptz default now()
);
```

### 4.2 exercises

```sql
create table public.exercises (
  id                      uuid default uuid_generate_v4() primary key,
  language                text not null,         -- 'zh' | 'en'
  level                   int not null check (level between 1 and 5),
  title                   text not null,
  content                 text not null,         -- full transcript used by scoring AI
  audio_url               text not null,         -- Cloudflare R2 public URL
  duration_seconds        int not null,          -- prompt audio length
  target_summary_seconds  int not null,          -- expected user summary length
  is_active               boolean default true,  -- soft delete / draft support
  created_at              timestamptz default now()
);
```

### 4.3 sessions

```sql
create table public.sessions (
  id               uuid default uuid_generate_v4() primary key,
  user_id          uuid references public.users(id) on delete cascade not null,
  exercise_id      uuid references public.exercises(id) not null,
  language         text not null,   -- denormalised for query convenience
  level            int not null,    -- denormalised from exercise
  transcript       text,            -- Whisper output
  audio_url        text,            -- user recording on R2 (optional)
  score            int check (score between 0 and 100),
  feedback         jsonb,           -- SessionFeedback object (see §4.5)
  duration_seconds int,             -- actual length of user's recording
  created_at       timestamptz default now()
);
```

### 4.4 streaks

```sql
create table public.streaks (
  id            uuid default uuid_generate_v4() primary key,
  user_id       uuid references public.users(id) on delete cascade not null,
  date          date not null,
  session_count int default 0,
  best_score    int,
  unique(user_id, date)
);

-- Use INSERT ... ON CONFLICT DO UPDATE after every session
```

### 4.5 SessionFeedback JSON Shape

```typescript
interface SessionFeedback {
  score: number                 // 0–100 aggregate
  summary: string               // 2–3 sentence overall comment

  dimensions: {
    completeness: { score: number; comment: string }  // 0–25
    logic:        { score: number; comment: string }  // 0–25
    conciseness:  { score: number; comment: string }  // 0–25
    timing:       { score: number; comment: string }  // 0–25
  }

  highlights:    string[]       // 2–3 things done well
  improvements:  string[]       // 2–3 specific actionable suggestions
}
```

### 4.6 Row Level Security Policies

```sql
alter table public.users     enable row level security;
alter table public.sessions  enable row level security;
alter table public.streaks   enable row level security;
alter table public.exercises enable row level security;

-- Users can only read/write their own profile
create policy "own_user" on public.users
  for all using (auth.uid() = id);

-- Users can only access their own sessions
create policy "own_sessions" on public.sessions
  for all using (auth.uid() = user_id);

-- Users can only access their own streaks
create policy "own_streaks" on public.streaks
  for all using (auth.uid() = user_id);

-- Exercises are public read, admin write
create policy "public_exercises" on public.exercises
  for select using (is_active = true);
```

### 4.7 Indexes

```sql
-- History page: paginated sessions per user, ordered by recency
create index sessions_user_created_idx
  on public.sessions (user_id, created_at desc);

-- Score trend queries (last N sessions per user)
create index sessions_user_level_idx
  on public.sessions (user_id, level, created_at desc);

-- The unique(user_id, date) constraint on streaks implicitly creates an index,
-- covering all streak lookups and upserts. No additional index needed.
```

---

## 5. API Routes

### 5.1 POST /api/transcribe

| Item | Detail |
|---|---|
| Auth | Required — Supabase JWT in Authorization header |
| Content-Type | multipart/form-data |
| Request | `{ audio: File, language: 'zh' \| 'en' }` |
| Response 200 | `{ transcript: string }` |
| Response 400 | `{ error: 'Audio file required' }` |
| Response 429 | `{ error: 'Rate limit exceeded' }` — 10 req/min per user |
| Upstream | OpenAI Whisper API — audio/webm and audio/mp4 both accepted |
| Side effects | None — transcription only, session not saved yet |

### 5.2 POST /api/score

| Item | Detail |
|---|---|
| Auth | Required |
| Content-Type | application/json |
| Request | `{ transcript, exerciseId, language, durationSeconds, audioUrl?: string }` |
| Response 200 | `{ feedback: SessionFeedback, sessionId: string }` |
| Upstream | DeepSeek API — structured JSON response |
| Side effects | Inserts row into sessions. Upserts row in streaks. |
| Error handling | If DeepSeek returns invalid JSON, retry once. If still invalid, return 500 with raw text for debugging. |

### 5.3 POST /api/upload-audio

| Item | Detail |
|---|---|
| Auth | Required |
| Purpose | Optionally store user recording on R2 for playback in history view |
| Request | `{ audio: File, sessionId: string }` |
| Response 200 | `{ audioUrl: string }` — public R2 URL |
| Path pattern | `sessions/{userId}/{sessionId}.webm` |
| Note | Call before /api/score if audio storage is enabled. Pass returned URL as `audioUrl` in the score request body. |
| Orphan file risk | If upload succeeds but the subsequent /api/score call fails, an audio file exists on R2 with no matching session row. Two acceptable strategies: (1) run a periodic R2 cleanup job that deletes files with no corresponding session; (2) move upload logic inside /api/score so both happen atomically in one request. Option 2 is simpler for Phase 1. |

---

## 6. AI Scoring System

### 6.1 DeepSeek System Prompt

```
You are an expert spoken communication coach specialising in
logical expression and verbal summarisation.

Your task: evaluate how well a user verbally summarised
the given source content.

Score across four dimensions (25 points each, total 100):

1. COMPLETENESS (25pts)
   Did they cover the key information?
   What critical points were missing or well-preserved?

2. LOGIC (25pts)
   Was the order clear and logical?
   Did the structure make sense independently of the source?

3. CONCISENESS (25pts)
   Were there filler words, repetition, or circular sentences?
   Did they say the same thing multiple ways?

4. TIMING (25pts)
   Was the length appropriate for the level?
   Too short = missed content. Too long = not concise.

CRITICAL: Respond ONLY in valid JSON matching this exact structure.
No markdown. No preamble. No explanation outside the JSON.
Language of feedback must match the 'language' field in the request.

{
  "score": <integer 0-100>,
  "summary": "<2-3 sentence overall comment>",
  "dimensions": {
    "completeness": { "score": <integer 0-25>, "comment": "<string>" },
    "logic":        { "score": <integer 0-25>, "comment": "<string>" },
    "conciseness":  { "score": <integer 0-25>, "comment": "<string>" },
    "timing":       { "score": <integer 0-25>, "comment": "<string>" }
  },
  "highlights":   ["<string>", "<string>"],
  "improvements": ["<string>", "<string>"]
}
```

### 6.2 User Prompt Template

```
SOURCE CONTENT:
{exerciseContent}

USER SUMMARY ({durationSeconds}s, target: {targetDurationSeconds}s):
{transcript}

Evaluate and return JSON.
```

### 6.3 Response Parsing

```typescript
// lib/deepseek.ts
// DeepSeek occasionally wraps response in markdown code fences
// Always strip before parsing

const raw = response.choices[0].message.content
const cleaned = raw.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim()
const feedback = SessionFeedbackSchema.parse(JSON.parse(cleaned))  // Zod validation
```

### 6.4 Prompt Iteration Log

Maintain a local `PROMPT_CHANGELOG.md` during Phase 1. For each iteration record:

- Version number and date
- What changed in the prompt
- What problem it solved (e.g. "scores were too generous on timing dimension")
- Subjective assessment: did it improve?

> The scoring prompt is the product's core IP. Users can copy the UI; they cannot copy a well-calibrated prompt tuned over weeks of personal use.

---

## 7. Frontend Architecture

### 7.1 Directory Structure

```
app/
  (auth)/
    login/page.tsx
    signup/page.tsx
  (app)/
    layout.tsx                  ← protected layout, validates Supabase session
    dashboard/page.tsx          ← streak counter, today's progress, quick-start CTA
    practice/
      page.tsx                  ← level + language selector
      [exerciseId]/page.tsx     ← active practice session
    history/page.tsx            ← past sessions list with scores
    progress/page.tsx           ← score trend chart, streak calendar heatmap
    billing/page.tsx            ← "Coming soon" placeholder (Phase 3)
  api/
    transcribe/route.ts
    score/route.ts
    upload-audio/route.ts
    stripe/                     ← Phase 3 only
      webhook/route.ts
      create-checkout/route.ts
  layout.tsx
  page.tsx                      ← root: redirect to /dashboard or /login

components/
  recorder/
    AudioRecorder.tsx           ← orchestrates full recording flow
    RecordButton.tsx            ← hold-to-record, handles touch + mouse events
    AudioWaveform.tsx           ← AnalyserNode visualisation during recording
  exercise/
    ExercisePlayer.tsx          ← plays prompt audio, shows transcript
    ScoreCard.tsx               ← renders SessionFeedback with dimension breakdown
    LevelBadge.tsx
  dashboard/
    StreakCounter.tsx
    TodayProgress.tsx
    ScoreTrend.tsx              ← recharts LineChart, last 30 sessions
  layout/
    Navbar.tsx
    BottomNav.tsx               ← mobile bottom navigation (4 tabs)

hooks/
  useRecorder.ts                ← MediaRecorder state machine (see §7.2)
  useStreak.ts                  ← fetch + calculate current streak
  usePracticeSession.ts         ← orchestrates full session flow

lib/
  supabase/
    client.ts                   ← browser Supabase client
    server.ts                   ← server Supabase client (service role key)
  whisper.ts                    ← Whisper API wrapper
  deepseek.ts                   ← DeepSeek API wrapper + prompt builder
  r2.ts                         ← Cloudflare R2 upload helper (aws4fetch)
  permissions.ts                ← canPractice(), isPro() — always true in Phase 1
  utils.ts

types/index.ts                  ← SessionFeedback, Exercise, Session, User
```

### 7.2 useRecorder State Machine

| State | Description | Transitions |
|---|---|---|
| idle | No recording in progress | → requesting-permission on button press |
| requesting-permission | Awaiting getUserMedia() | → ready on grant, → error on deny |
| ready | Mic granted, waiting for user | → recording on button hold |
| recording | MediaRecorder active, chunks collecting | → processing on button release |
| processing | Uploading to Whisper + scoring | → done on success, → error on failure |
| done | Score received and displayed | → idle on "try again" |
| error | Any failure state | → idle on dismiss |

### 7.3 Recording Technical Notes

- MediaRecorder is built into all modern browsers — no external library required
- iOS Safari 14.5+ produces `audio/mp4`. Chrome/Android produces `audio/webm`. Whisper accepts both.
- Detect format at runtime: `MediaRecorder.isTypeSupported('audio/webm')` and pass correct MIME type
- Implement silence detection: auto-stop after 2.5s of silence to avoid uploading dead air
- Show waveform visualisation via `AnalyserNode` (Web Audio API) during recording for user confidence
- Minimum recording length: 3 seconds — reject shorter attempts with a friendly message
- Maximum recording length: enforce per-level cap (e.g. 3x the target summary length) to prevent runaway uploads

---

## 8. Content Library

### 8.1 Level Definitions

| Level | Prompt Duration | Target Summary | Complexity | Example Content |
|---|---|---|---|---|
| 1 | ~30s | 20–25s | Single event, clear timeline, 3–4 key facts | News brief, folk tale excerpt, wildlife narration |
| 2 | ~45s | 30–35s | Cause + effect, basic synthesis required | News report, myth/legend segment, blog paragraph |
| 3 | ~60s | 40–45s | Multiple information layers, grouping required | Current affairs, YouTube explainer clip, podcast excerpt |
| 4 | ~90s | 50–55s | Argument + evidence, logical structure required | TED clip, opinion piece, business case, historical analysis |
| 5 | ~2–3min | 60–80s | Full narrative arc, structural compression needed | Complete news story, interview highlights, full short story |

### 8.2 Content Sources

**Chinese:**
- News: 每日人物, 三联生活周刊 audio editions — strong narrative structure
- History / folklore: 山海经, 聊斋 adaptations — short self-contained stories, natural for level 1–2
- Podcast clips: 故事FM — first-person narratives, excellent for level 3–4
- Documentary narration: 舌尖上的中国 — clean spoken Mandarin, clear structure

**English:**
- NPR News Now segments — 60–90s, broadcast-standard structure, ideal for level 2–3
- BBC 6 Minute English — designed for language learners, built-in difficulty grading
- Vox / Kurzgesagt YouTube — explanatory content with strong logical flow, level 3–4
- TED-Ed clips — argument + evidence structure, ideal for level 4

### 8.3 Copyright Strategy

| Phase | Approach | Risk |
|---|---|---|
| Phase 1 (solo) | Any source — personal use only, not distributed | None |
| Phase 2 (beta, <50 users) | Self-recorded readings of public domain texts. Wikipedia content (CC BY-SA). Original recordings. | Low |
| Phase 3 (public) | Fully original content only. Commission voice actors. ~200 exercises ≈ ¥1000–1500 one-time cost. | None |

> For Phase 2+: record exercise audio yourself or with a friend. 200 exercises × 60s average = ~3.5 hours of recording. One-time effort, zero ongoing cost.

### 8.4 TTS Pre-Generation Workflow

Exercise audio is generated once in batch and stored permanently on R2. This is the only cost-free path at scale — generating on-demand per user request would add latency and ongoing cost.

**API:** OpenAI TTS (`tts-1` model, voice `onyx` for Chinese male narration or `nova` for a neutral voice). Cost: $15 / 1M characters — negligible for a library of 200 exercises.

**Script outline** (`scripts/generate-tts.ts`):

```typescript
// reads exercises from a local JSON seed file,
// calls OpenAI TTS for each entry without an audio_url,
// uploads the resulting MP3 to R2,
// updates the seed file (or Supabase directly) with the public R2 URL

for (const exercise of exercises) {
  const audio = await openai.audio.speech.create({
    model: 'tts-1',
    voice: exercise.language === 'zh' ? 'onyx' : 'nova',
    input: exercise.content,
  })
  const buffer = Buffer.from(await audio.arrayBuffer())
  const r2Key = `exercises/${exercise.id}.mp3`
  await r2.put(r2Key, buffer, { httpMetadata: { contentType: 'audio/mpeg' } })
  exercise.audio_url = `${process.env.CLOUDFLARE_R2_PUBLIC_URL}/${r2Key}`
}
```

**R2 path pattern:** `exercises/{exerciseId}.mp3`

**Run once per content batch.** Re-run only when new exercises are added or audio needs to be regenerated. The script is idempotent — skip exercises that already have an `audio_url`.

---

## 9. Permissions & Monetisation

### 9.1 Permissions System

```typescript
// lib/permissions.ts

export function canPractice(user: User): boolean {
  // Phase 1: always open — no restrictions
  return true

  // Phase 3 implementation:
  // if (isPro(user)) return true
  // const count = await getTodaySessionCount(user.id)
  // return count < FREE_DAILY_LIMIT  // 5
}

export function isPro(user: User): boolean {
  // Phase 1: always false
  return false

  // Phase 3:
  // return user.plan === 'pro' &&
  //   user.subscription_status === 'active' &&
  //   new Date(user.plan_expires_at) > new Date()
}
```

### 9.2 Pricing Model (Phase 3)

| Tier | Price | Limits | Notes |
|---|---|---|---|
| Free | $0 | 5 sessions/day, Chinese only | Enough to experience value |
| Pro Monthly | $6.99 USD / ¥49.99 per month | Unlimited, Chinese + English | Reference: Duolingo Plus $6.99/mo |
| Pro Annual | $49.99 USD / ¥299 per year | Unlimited, Chinese + English | ~40% discount vs monthly |

### 9.3 Stripe Integration Outline (Phase 3)

- Create two Stripe Products: `pro_monthly` and `pro_annual` with respective prices
- `POST /api/stripe/create-checkout` → creates Stripe Checkout session → redirect user
- `POST /api/stripe/webhook` → handles:
  - `checkout.session.completed` → set `users.plan = 'pro'`, `subscription_status = 'active'`
  - `customer.subscription.deleted` → set `plan = 'free'`, `subscription_status = 'canceled'`
  - `invoice.payment_failed` → notify user via email
- Verify all webhook payloads with `Stripe-Signature` header before processing
- Add `/app/(app)/billing/page.tsx` with "Manage Subscription" → Stripe Customer Portal link

---

## 10. PWA Configuration

### 10.1 next.config.js

```javascript
const withPWA = require('next-pwa')({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/.*\.r2\.dev\/.*/,
      handler: 'CacheFirst',
      options: {
        cacheName: 'audio-cache',
        expiration: { maxEntries: 100 }
      }
    }
  ]
})

module.exports = withPWA({ /* your next config */ })
```

### 10.2 public/manifest.json

```json
{
  "name": "讲清楚 SayClear",
  "short_name": "SayClear",
  "description": "Train your spoken summarisation and logical expression",
  "start_url": "/dashboard",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#4f46e5",
  "orientation": "portrait",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

### 10.3 Browser Compatibility

| Browser / Platform | MediaRecorder | PWA Install | Audio Format |
|---|---|---|---|
| Chrome Android | ✓ | ✓ Add to Home Screen prompt | audio/webm |
| Safari iOS 14.5+ | ✓ | ✓ Manual Add to Home Screen | audio/mp4 |
| Chrome Desktop | ✓ | ✓ Desktop PWA | audio/webm |
| Firefox | ✓ | Not supported | Not targeted — Firefox desktop users are out of scope for Phase 1–2 |
| Samsung Internet | ✓ | ✓ | audio/webm |

---

## 11. Build Order

### Week 1 — Core Loop

- [ ] Next.js project init: `npx create-next-app@latest` with TypeScript + Tailwind
- [ ] Supabase project created, all tables and RLS policies applied from §4
- [ ] Supabase Auth integrated: email/password + Google OAuth
- [ ] Seed 5–10 exercises manually in Supabase (mix of zh/en, levels 1–3)
- [ ] Exercise player page: fetches exercise, plays audio, shows transcript
- [ ] `useRecorder` hook: idle → recording → processing state machine
- [ ] `/api/transcribe` working end-to-end with real Whisper API
- [ ] `/api/score` working with real DeepSeek API, response saved to Supabase
- [ ] `ScoreCard` component renders all four dimensions + suggestions
- [ ] **Definition of done:** complete session start to score in under 15 seconds (Whisper + DeepSeek are two serial API calls; 15s is realistic, 10s is too aggressive)

### Week 2 — Tracking

- [ ] Dashboard page: today's session count, current streak display
- [ ] Streak upsert logic after every session (`INSERT ... ON CONFLICT DO UPDATE`)
- [ ] History page: paginated list of past sessions with score and date
- [ ] Session detail page: full SessionFeedback breakdown, recording playback
- [ ] Progress page: recharts LineChart of score over last 30 sessions
- [ ] Streak calendar: GitHub-style heatmap of daily practice

### Week 3 — Polish & PWA

- [ ] Mobile-optimised UI: bottom navigation, touch-friendly hold-to-record button
- [ ] PWA manifest + next-pwa service worker
- [ ] Silence detection in `useRecorder` (auto-stop after 2.5s)
- [ ] Audio waveform visualisation during recording (AnalyserNode)
- [ ] Loading states, error boundaries, empty states for all pages
- [ ] "Add to home screen" prompt on dashboard for eligible browsers
- [ ] Dark mode (optional)

### Phase 2 (opening beta)

- [ ] Rate limiting middleware on all `/api/*` routes
- [ ] Email confirmation flow (Supabase built-in)
- [ ] Admin seed script: bulk insert exercises from JSON file
- [ ] Billing placeholder page: "Pro plan coming soon"
- [ ] Basic analytics: track session counts per day in Supabase
- [ ] Sentry error monitoring: install `@sentry/nextjs`, capture API route errors and client-side exceptions. Must be live before beta opens.

### Phase 3 (monetisation)

- [ ] Stripe integration per §9.3
- [ ] Free tier enforcement in `permissions.ts`
- [ ] Billing management page with Stripe Customer Portal
- [ ] App Store submission if warranted: wrap PWA with Capacitor or rebuild in React Native

---

## 12. Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# OpenAI (Whisper STT)
OPENAI_API_KEY=sk-...

# DeepSeek (AI Scoring)
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com

# Cloudflare R2 (Audio Storage)
CLOUDFLARE_R2_ACCOUNT_ID=
CLOUDFLARE_R2_ACCESS_KEY_ID=
CLOUDFLARE_R2_SECRET_ACCESS_KEY=
CLOUDFLARE_R2_BUCKET_NAME=sayclear-audio
CLOUDFLARE_R2_PUBLIC_URL=https://pub-xxxx.r2.dev

# Stripe — Phase 3 only, leave blank until needed
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# App
NEXT_PUBLIC_APP_URL=https://sayclear.app
FREE_DAILY_SESSION_LIMIT=5
```

> `NEXT_PUBLIC_` prefix exposes variables to the browser bundle. Never prefix secret keys (Supabase service role, Stripe secret, DeepSeek, R2 credentials) with `NEXT_PUBLIC_`.

---

## 13. Known Gotchas & Decisions

| Area | Issue | Decision |
|---|---|---|
| Audio format | iOS Safari produces audio/mp4, not audio/webm | Detect MIME type via `MediaRecorder.isTypeSupported()` and pass correct type to Whisper |
| Supabase free tier | Projects pause after 7 days of inactivity | Phase 1: acceptable. Phase 2+: upgrade to Pro ($25/mo) before opening beta |
| DeepSeek availability | Occasional rate limiting under high load | Add retry logic (1 retry with 2s delay) in `deepseek.ts`. Log failures to Supabase. |
| R2 vs Supabase Storage | Supabase Storage egress is expensive for audio at scale | All audio (exercises + user recordings) goes to Cloudflare R2. Only text/JSON in Supabase. |
| Scoring subjectivity | AI scores may feel arbitrary to users | Always show dimension breakdown. Let users flag disagreements. Use flags to improve prompt. |
| PWA on iOS | No automatic install prompt — Safari requires manual Add to Home Screen | Show instructional tooltip on first visit for Safari iOS users |
| Silence at end of recording | Whisper charges for silence too | Trim trailing silence before upload using VAD (voice activity detection) |
| DeepSeek JSON reliability | Model occasionally wraps JSON in markdown code fences | Strip `json ... ` wrapper before `JSON.parse()`. Validate with Zod against SessionFeedback shape. |
| Streak timezone | Server and user may be in different timezones | Store streak `date` in user's local timezone. Pass client timezone offset in session request. |
| Recording on background tab | MediaRecorder may pause when tab is backgrounded on iOS | Warn user to keep app in foreground during recording. Detect `visibilitychange` and cancel gracefully. |