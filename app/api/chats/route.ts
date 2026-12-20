import { NextResponse } from 'next/server'
import { getSessionUserId } from '@/lib/server/auth'
import { listChats } from '@/lib/server/store'

export async function GET() {
  const userId = await getSessionUserId()
  if (!userId) return NextResponse.json({ chats: [] })
  return NextResponse.json({ chats: await listChats(userId) })
}
