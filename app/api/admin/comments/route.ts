import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/server/admin'
import { jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { deleteAdminComment, listAdminComments, writeAdminAudit } from '@/lib/server/store'

export async function GET(request: Request) {
  const access = await requireOwner()
  if ('response' in access) return access.response
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? ''
  if (query.length > 80) return jsonError('Search text must be 80 characters or fewer', 400)
  return NextResponse.json({ comments: await listAdminComments(query) })
}

export async function DELETE(request: Request) {
  const access = await requireOwner()
  if ('response' in access) return access.response
  const tooMany = await limit(['adminAction'], access.userId)
  if (tooMany) return tooMany

  const body = (await request.json().catch(() => null)) as { id?: unknown } | null
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!id || id.length > 80) return jsonError('Choose a valid comment', 400)
  const comment = await deleteAdminComment(id)
  if (!comment) return jsonError('Comment not found', 404)
  await writeAdminAudit(access.userId, 'comment.deleted', comment.siteOwnerId, comment.siteOwnerUsername, {
    commentId: comment.id,
    authorUsername: comment.authorUsername,
  })
  return NextResponse.json({ ok: true })
}
