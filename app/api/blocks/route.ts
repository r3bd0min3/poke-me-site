import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { block, getUserById, listBlockedUsers, unblock } from '@/lib/server/store'

async function targetIdFrom(request: Request) {
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null
  return typeof body?.userId === 'string' ? body.userId : ''
}

export async function GET() {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Not logged in', 401)
  return NextResponse.json({ users: await listBlockedUsers(userId) })
}

export async function POST(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Not logged in', 401)
  const tooMany = await limit(['block'], userId)
  if (tooMany) return tooMany
  const targetId = await targetIdFrom(request)
  if (!targetId || targetId === userId || !(await getUserById(targetId))) return jsonError('User not found', 404)
  await block(userId, targetId)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Not logged in', 401)
  const tooMany = await limit(['block'], userId)
  if (tooMany) return tooMany
  const targetId = await targetIdFrom(request)
  if (!targetId || targetId === userId) return jsonError('User not found', 404)
  await unblock(userId, targetId)
  return NextResponse.json({ ok: true })
}
