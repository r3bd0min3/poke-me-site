import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { and, eq, lt } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { db } from './db'
import { sessions, users } from './db/schema'

const COOKIE = 'pokeme_session'
const SESSION_DAYS = 30

/** Demo/test accounts are for local development only, unless explicitly enabled. */
export const DEMO_ENABLED = process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_ACCOUNTS === '1'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies()
  const token = store.get(COOKIE)?.value
  if (!token) return null
  const [row] = await db
    .select({ userId: sessions.userId, expiresAt: sessions.expiresAt, suspendedAt: users.suspendedAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, hashToken(token)))
    .limit(1)
  if (!row || row.expiresAt <= Date.now()) return null
  if (row.suspendedAt !== null) {
    await db.delete(sessions).where(eq(sessions.userId, row.userId))
    return null
  }
  return row.userId
}

export async function startSession(userId: string) {
  const store = await cookies()
  const previous = store.get(COOKIE)?.value
  if (previous) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(previous)))
  // Opportunistic cleanup of this user's expired sessions.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, Date.now())))

  const token = randomBytes(32).toString('hex')
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  })
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
}

export async function endSession() {
  const store = await cookies()
  const token = store.get(COOKIE)?.value
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)))
  store.delete(COOKIE)
}

export async function clearSessionCookie() {
  const store = await cookies()
  store.delete(COOKIE)
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}
