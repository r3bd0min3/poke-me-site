import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { createPostComment, getPostAuthorId, isBlockedBetween, listPostComments } from '@/lib/server/store'

const COMMENT_LIMIT = 500

async function visiblePost(postId: string, viewerId: string | null) {
  const authorId = await getPostAuthorId(postId)
  if (!authorId || (viewerId && authorId !== viewerId && (await isBlockedBetween(viewerId, authorId)))) return false
  return true
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewerId = await getSessionUserId()
  if (!(await visiblePost(id, viewerId))) return jsonError('This post does not exist', 404)
  return NextResponse.json({ comments: await listPostComments(id, viewerId) })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authorId = await getSessionUserId()
  if (!authorId) return jsonError('Log in to comment on a post', 401)
  const tooMany = await limit(['postComment'], authorId)
  if (tooMany) return tooMany

  const { id } = await params
  if (!(await visiblePost(id, authorId))) return jsonError('This post does not exist', 404)
  const body = (await request.json().catch(() => null)) as { text?: unknown; parentId?: unknown } | null
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const parentId = typeof body?.parentId === 'string' ? body.parentId : null
  if (!text) return jsonError('Write a comment first', 400)
  if (text.length > COMMENT_LIMIT) return jsonError(`Comments must be ${COMMENT_LIMIT} characters or fewer`, 400)

  const result = await createPostComment(id, authorId, parentId, text)
  if (result === 'not_found') return jsonError('This post does not exist', 404)
  if (result === 'invalid_parent') return jsonError('The comment you are replying to could not be found', 404)
  return NextResponse.json({ ok: true })
}
