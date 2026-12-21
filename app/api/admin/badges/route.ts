import { NextResponse } from 'next/server'
import { CREATOR_USERNAME } from '@/lib/badges'
import type { BadgeRarity } from '@/lib/types'
import { requireOwner } from '@/lib/server/admin'
import { jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { createCustomBadge, listAdminBadges, writeAdminAudit } from '@/lib/server/store'

const RARITIES: BadgeRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

function isRarity(value: unknown): value is BadgeRarity {
  return typeof value === 'string' && RARITIES.includes(value as BadgeRarity)
}

export async function GET() {
  const access = await requireOwner()
  if ('response' in access) return access.response
  return NextResponse.json({ badges: await listAdminBadges() })
}

export async function POST(request: Request) {
  const access = await requireOwner()
  if ('response' in access) return access.response
  const tooMany = await limit(['adminAction'], access.userId)
  if (tooMany) return tooMany

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim() : ''
  if (title.length < 2 || title.length > 36) return jsonError('Badge names must be 2–36 characters', 400)
  if (description.length < 4 || description.length > 200) return jsonError('Descriptions must be 4–200 characters', 400)
  if (!isRarity(body?.rarity)) return jsonError('Choose a valid badge rarity', 400)

  const badge = await createCustomBadge(access.userId, title, description, body.rarity)
  await writeAdminAudit(access.userId, 'badge.created', access.userId, CREATOR_USERNAME, {
    badgeId: badge.id,
    title: badge.title,
  })
  return NextResponse.json({ badge }, { status: 201 })
}
