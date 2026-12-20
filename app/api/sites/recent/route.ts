import { NextResponse } from 'next/server'
import { getSessionUserId } from '@/lib/server/auth'
import { listRecentPreviews } from '@/lib/server/store'

export async function GET() {
  const viewerId = await getSessionUserId()
  return NextResponse.json({ sites: await listRecentPreviews(viewerId) })
}
