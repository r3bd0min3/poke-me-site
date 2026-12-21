import { NextResponse } from 'next/server'
import { CREATOR_USERNAME } from '@/lib/badges'
import { clearSessionCookie, DEMO_ENABLED, endSession, getSessionUserId, jsonError, startSession } from '@/lib/server/auth'
import { checkPassword } from '@/lib/server/password'
import { clientIp, hashSubject, limit } from '@/lib/server/rate-limit'
import {
  UsernameTakenError,
  createUser,
  deleteUserAccount,
  findUserByUsername,
  getUserById,
  listDemoUsers,
  toPublicUser,
} from '@/lib/server/store'
import { deleteUserMedia, UserMediaDeletionError } from '@/lib/server/storage'

const USERNAME = /^[a-zA-Z0-9_]{4,20}$/
async function readCredentials(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const username = typeof body?.username === 'string' ? body.username.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  return { username, password, body }
}

export async function GET(_request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  if (action === 'me') {
    const userId = await getSessionUserId()
    return NextResponse.json({ user: userId ? await toPublicUser(userId) : null })
  }
  if (action === 'demo-users') {
    return NextResponse.json({ users: DEMO_ENABLED ? await listDemoUsers() : [] })
  }
  return jsonError('Not found', 404)
}

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params

  if (action === 'signup') {
    const tooMany = await limit(['signup', 'signupDay'], hashSubject(clientIp(request)))
    if (tooMany) return tooMany
    const { username, password, body } = await readCredentials(request)
    if (body?.acceptCommunity !== true) {
      return jsonError('Accept and understand that Poke Me is a space for everyone and anyone to register.', 400)
    }
    if (!USERNAME.test(username)) return jsonError('Usernames are 4–20 letters, numbers or underscores.', 400)
    if (username.toLowerCase() === CREATOR_USERNAME) return jsonError(`The creator username @${CREATOR_USERNAME} is reserved and unavailable.`, 409)
    if (password.length < 8 || password.length > 128) return jsonError('Password must be 8–128 characters', 400)
    if (await findUserByUsername(username)) return jsonError('That username is taken', 409)
    try {
      const user = await createUser(username, password)
      await startSession(user.id)
      return NextResponse.json({ user: await toPublicUser(user.id) })
    } catch (error) {
      if (error instanceof UsernameTakenError) return jsonError('That username is taken', 409)
      throw error
    }
  }

  if (action === 'login') {
    const ip = clientIp(request)
    const { username, password } = await readCredentials(request)
    const tooMany =
      (await limit(['login'], hashSubject(ip))) ??
      (await limit(['loginUser'], hashSubject(`${ip}|${username.toLowerCase()}`)))
    if (tooMany) return tooMany
    const user = await findUserByUsername(username)
    if (!user || !password || (user.isDemo && !DEMO_ENABLED) || !checkPassword(password, user.salt, user.passwordHash)) {
      return jsonError('Wrong username or password', 401)
    }
    if (user.suspendedAt !== null) return jsonError('This account has been permanently suspended.', 403)
    await startSession(user.id)
    return NextResponse.json({ user: await toPublicUser(user.id) })
  }

  if (action === 'logout') {
    await endSession()
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete-account') {
    const userId = await getSessionUserId()
    if (!userId) return jsonError('Not logged in', 401)
    const tooMany = await limit(['accountDelete'], userId)
    if (tooMany) return tooMany

    const { username, password } = await readCredentials(request)
    const user = await getUserById(userId)
    if (!user || user.isDemo || user.username === CREATOR_USERNAME) return jsonError('This account cannot be deleted.', 403)
    if (username.toLowerCase() !== user.username || !password || !checkPassword(password, user.salt, user.passwordHash)) {
      return jsonError('Username or password is incorrect', 401)
    }

    try {
      await deleteUserMedia(userId)
    } catch (error) {
      if (error instanceof UserMediaDeletionError) return jsonError(error.message, 503)
      throw error
    }

    if (!(await deleteUserAccount(userId))) return jsonError('Account could not be found.', 404)
    await clearSessionCookie()
    return NextResponse.json({ ok: true })
  }

  if (action === 'demo-switch') {
    // Test accounts only: real accounts always require their password.
    if (!DEMO_ENABLED) return jsonError('Not found', 404)
    const { body } = await readCredentials(request)
    const user = typeof body?.userId === 'string' ? await getUserById(body.userId) : undefined
    if (!user?.isDemo || user.suspendedAt !== null) return jsonError('Only active demo test accounts can be switched into', 403)
    await startSession(user.id)
    return NextResponse.json({ user: await toPublicUser(user.id) })
  }

  return jsonError('Not found', 404)
}
