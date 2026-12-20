import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import {
  findThread,
  findUserByUsername,
  getPokeStatus,
  getReceivedPokeCount,
  getSite,
  isBlockedBetween,
} from '@/lib/server/store'

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const viewerId = await getSessionUserId()
  const user = await findUserByUsername(username)
  const site = user ? await getSite(user.id) : null
  if (!user || !site || (viewerId && (await isBlockedBetween(viewerId, user.id)))) {
    return jsonError('This Poke Site does not exist', 404)
  }
  const [pokeStatus, receivedPokeCount] = await Promise.all([
    getPokeStatus(viewerId, user.id),
    site.showPokeCount ? getReceivedPokeCount(user.id) : null,
  ])
  const threadId = viewerId && pokeStatus === 'mutual' ? ((await findThread(viewerId, user.id))?.id ?? null) : null
  return NextResponse.json({ site, pokeStatus, threadId, receivedPokeCount })
}
