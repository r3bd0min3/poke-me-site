import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { findUserByUsername, getAge, isBlockedBetween, poke } from '@/lib/server/store'
import { ageGap } from '@/lib/site-utils'

export async function POST(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to poke people', 401)
  const tooMany = await limit(['poke', 'pokeDay'], userId)
  if (tooMany) return tooMany

  const body = (await request.json().catch(() => null)) as { username?: unknown; confirmAgeGap?: unknown } | null
  const target = typeof body?.username === 'string' ? await findUserByUsername(body.username) : undefined
  if (!target || target.suspendedAt !== null || (await isBlockedBetween(userId, target.id))) return jsonError('User not found', 404)
  if (target.id === userId) return jsonError("You can't poke yourself (nice try)", 400)

  // Warn (don't block) when the youngest allowed age and someone 17+ are involved, in either direction.
  const gap = ageGap(await getAge(userId), await getAge(target.id))
  if (gap && body?.confirmAgeGap !== true) {
    return NextResponse.json(
      { error: 'Please confirm before poking.', code: 'age_gap', direction: gap },
      { status: 409 },
    )
  }
  return NextResponse.json(await poke(userId, target.id))
}
