import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { listNotifications, markNotificationsRead } from '@/lib/server/store'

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
