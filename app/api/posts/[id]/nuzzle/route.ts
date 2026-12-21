import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { getPostAuthorId, isBlockedBetween, togglePostNuzzle } from '@/lib/server/store'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to Nuzzle a post', 401)
  const tooMany = await limit(['postNuzzle'], userId)
  if (tooMany) return tooMany

  const { id } = await params
  const authorId = await getPostAuthorId(id)
  if (!authorId || (authorId !== userId && (await isBlockedBetween(userId, authorId)))) {
    return jsonError('This post does not exist', 404)
  }
  if (authorId === userId) return jsonError('You cannot Nuzzle your own post', 400)
  const { nuzzled } = await togglePostNuzzle(id, userId, authorId)
  return NextResponse.json({ nuzzled })
}
