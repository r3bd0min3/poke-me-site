import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import {
  createSiteComment,
  deleteSiteComment,
  findUserByUsername,
  getSite,
  isBlockedBetween,
  listSiteComments,
} from '@/lib/server/store'

const COMMENT_LIMIT = 500

async function targetUser(username: string) {
  const user = await findUserByUsername(username)
  const site = user ? await getSite(user.id) : null
  return user && user.suspendedAt === null && site ? { user, site } : null
}

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const viewerId = await getSessionUserId()
  const target = await targetUser(username)
  if (!target || (viewerId && (await isBlockedBetween(viewerId, target.user.id)))) {
    return jsonError('This Poke Site does not exist', 404)
  }
  if (!target.site.commentsEnabled && viewerId !== target.user.id) {
    return NextResponse.json({ comments: [] })
  }
  return NextResponse.json({ comments: await listSiteComments(target.user.id, viewerId) })
}

export async function POST(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const authorId = await getSessionUserId()
  if (!authorId) return jsonError('Log in to leave a comment', 401)
  const tooMany = await limit(['comment', 'commentDay'], authorId)
  if (tooMany) return tooMany

  const { username } = await params
  const target = await targetUser(username)
  if (!target) return jsonError('This Poke Site does not exist', 404)
  if (authorId === target.user.id) return jsonError('You cannot comment on your own Poke Site', 400)
  if (!target.site.commentsEnabled) return jsonError('Comments are disabled for this Poke Site', 403)
  if (await isBlockedBetween(authorId, target.user.id)) {
    return jsonError('This Poke Site does not exist', 404)
  }

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text) return jsonError('Write a comment first', 400)
  if (text.length > COMMENT_LIMIT) return jsonError(`Comments must be ${COMMENT_LIMIT} characters or fewer`, 400)

  await createSiteComment(target.user.id, authorId, text)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const viewerId = await getSessionUserId()
  if (!viewerId) return jsonError('Log in to manage comments', 401)
  const tooMany = await limit(['commentDelete'], viewerId)
  if (tooMany) return tooMany

  const { username } = await params
  const target = await targetUser(username)
  if (!target) return jsonError('This Poke Site does not exist', 404)
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null
  const commentId = typeof body?.id === 'string' ? body.id : ''
  if (!commentId) return jsonError('Comment not found', 404)
  const result = await deleteSiteComment(commentId, target.user.id, viewerId)
  if (result === 'not_found') return jsonError('Comment not found', 404)
  if (result === 'forbidden') return jsonError('You cannot delete this comment', 403)
  return NextResponse.json({ ok: true })
}
