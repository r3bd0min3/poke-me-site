import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { deleteNotification, listNotifications, markNotificationsRead } from '@/lib/server/store'

export async function GET() {
  const userId = await getSessionUserId()
  if (!userId) return NextResponse.json({ notifications: [] })
  return NextResponse.json({ notifications: await listNotifications(userId) })
}

export async function POST() {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Not logged in', 401)
  await markNotificationsRead(userId)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Not logged in', 401)
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!id) return jsonError('Notification id is required', 400)
  if (!(await deleteNotification(userId, id))) return jsonError('Notification not found', 404)
  return NextResponse.json({ ok: true })
}
