import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { ValidationError, sanitizeSite } from '@/lib/server/sanitize'
import { listPreviews, saveSite } from '@/lib/server/store'

export async function GET() {
  const viewerId = await getSessionUserId()
  return NextResponse.json({ sites: await listPreviews(viewerId) })
}

export async function PUT(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to edit your Poke Site', 401)
  const tooMany = await limit(['save', 'saveDay'], userId)
  if (tooMany) return tooMany
  try {
    const update = sanitizeSite(await request.json())
    const site = await saveSite(userId, update)
    if (!site) return jsonError('Site not found', 404)
    return NextResponse.json({ site })
  } catch (error) {
    if (error instanceof ValidationError) return jsonError(error.message, 400)
    if (error instanceof SyntaxError) return jsonError('Invalid request', 400)
    throw error
  }
}
