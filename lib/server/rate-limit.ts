import 'server-only'
import { createHash } from 'node:crypto'
import { lt, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from './db'
import { rateLimits } from './db/schema'

/**
 * Every action has its own budget and window, so a burst of one kind of activity
 * (say, chat messages) can't starve another (say, logging in), and nothing is
 * allowed to run flat-out for long. Several rules can apply to one action: a short
 * window stops bursts, a long one stops slow, sustained abuse.
 */
export const RULES = {
  // Accounts (keyed by IP; `loginUser` is per IP + username to slow password guessing)
  signup: { limit: 5, windowSec: 60 * 60 },
  signupDay: { limit: 12, windowSec: 24 * 60 * 60 },
  login: { limit: 30, windowSec: 10 * 60 },
  loginUser: { limit: 8, windowSec: 10 * 60 },
  accountDelete: { limit: 5, windowSec: 60 * 60 },
  // Social actions (keyed by user)
  poke: { limit: 15, windowSec: 10 * 60 },
  pokeDay: { limit: 80, windowSec: 24 * 60 * 60 },
  message: { limit: 15, windowSec: 60 },
  messageHour: { limit: 250, windowSec: 60 * 60 },
  block: { limit: 20, windowSec: 60 * 60 },
  comment: { limit: 5, windowSec: 60 },
  commentDay: { limit: 50, windowSec: 24 * 60 * 60 },
  commentDelete: { limit: 30, windowSec: 60 * 60 },
  post: { limit: 5, windowSec: 60 },
  postDay: { limit: 50, windowSec: 24 * 60 * 60 },
  postComment: { limit: 10, windowSec: 60 },
  postNuzzle: { limit: 60, windowSec: 60 },
  // Content (keyed by user)
  save: { limit: 20, windowSec: 5 * 60 },
  saveDay: { limit: 300, windowSec: 24 * 60 * 60 },
  badgeDisplay: { limit: 30, windowSec: 5 * 60 },
  adminAction: { limit: 60, windowSec: 60 },
  upload: { limit: 8, windowSec: 10 * 60 },
  uploadDay: { limit: 40, windowSec: 24 * 60 * 60 },
  // External API (keyed by IP)
  movieSearch: { limit: 30, windowSec: 60 },
} as const

export type RuleName = keyof typeof RULES

export const hashSubject = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 24)

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip') || 'unknown'
}

/** Counts one hit against each rule and returns the first one that is over budget. */
async function hit(rules: RuleName[], subject: string): Promise<{ retryAfter: number } | null> {
  const now = Date.now()
  let blocked: { retryAfter: number } | null = null
  for (const name of rules) {
    const { limit, windowSec } = RULES[name]
    const windowMs = windowSec * 1000
    const windowStart = Math.floor(now / windowMs) * windowMs
    const [row] = await db
      .insert(rateLimits)
      .values({ key: `${name}:${subject}`, windowStart, count: 1 })
      .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
      .returning({ count: rateLimits.count })
    if (row.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000))
      if (!blocked || retryAfter > blocked.retryAfter) blocked = { retryAfter }
    }
  }
  // Housekeeping: now and then, drop counters older than two days.
  if (Math.random() < 0.02) {
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, now - 2 * 24 * 60 * 60 * 1000))
  }
  return blocked
}

function waitText(seconds: number): string {
  if (seconds < 90) return `${seconds} seconds`
  if (seconds < 90 * 60) return `${Math.ceil(seconds / 60)} minutes`
  return `${Math.ceil(seconds / 3600)} hours`
}

/** Returns a 429 response when any rule is exhausted, otherwise null. */
export async function limit(rules: RuleName[], subject: string): Promise<NextResponse | null> {
  const blocked = await hit(rules, subject)
  if (!blocked) return null
  return NextResponse.json(
    { error: `Slow down a little — try again in ${waitText(blocked.retryAfter)}.`, code: 'rate_limited' },
    { status: 429, headers: { 'Retry-After': String(blocked.retryAfter) } },
  )
}
