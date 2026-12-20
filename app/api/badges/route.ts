import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { getBadgeCollection, saveDisplayedBadges } from '@/lib/server/store'

export async function GET() {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to view your badge collection', 401)
  const badges = await getBadgeCollection(userId)
  const displayBadges = badges.filter((badge) => badge.earned && badge.displayed && badge.kind !== 'creator').map((badge) => badge.id)
  return NextResponse.json({ badges, displayBadges })
}

export async function PUT(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to manage your badges', 401)
  const tooMany = await limit(['badgeDisplay'], userId)
  if (tooMany) return tooMany

  const body = (await request.json().catch(() => null)) as { displayBadges?: unknown } | null
  if (!Array.isArray(body?.displayBadges) || body.displayBadges.length > 25) {
    return jsonError('Choose a valid list of earned badges', 400)
  }
  const requestedIds: string[] = []
  for (const badgeId of body.displayBadges) {
    if (typeof badgeId !== 'string' || badgeId.length > 60) return jsonError('Badge IDs must be text', 400)
    requestedIds.push(badgeId)
  }

  const displayBadges = await saveDisplayedBadges(userId, requestedIds)
  return NextResponse.json({ displayBadges })
}
