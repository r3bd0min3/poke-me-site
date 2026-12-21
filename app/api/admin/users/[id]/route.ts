import { NextResponse } from 'next/server'
import { CREATOR_USERNAME } from '@/lib/badges'
import { requireOwner } from '@/lib/server/admin'
import { jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { ValidationError, sanitizeSite } from '@/lib/server/sanitize'
import { deleteUserMedia, UserMediaDeletionError } from '@/lib/server/storage'
import {
  UsernameTakenError,
  deleteUserAccount,
  getUserById,
  grantCustomBadge,
  renameUserAccount,
  resetUserSite,
  restoreUserAccount,
  revokeCustomBadge,
  saveSite,
  suspendUserAccount,
  writeAdminAudit,
} from '@/lib/server/store'

const USERNAME = /^[a-zA-Z0-9_]{4,20}$/

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireOwner()
  if ('response' in access) return access.response
  const tooMany = await limit(['adminAction'], access.userId)
  if (tooMany) return tooMany

  const { id } = await params
  const target = await getUserById(id)
  if (!target) return jsonError('Account not found', 404)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body.action !== 'string') return jsonError('Invalid admin action', 400)

  switch (body.action) {
    case 'rename': {
      if (target.username === CREATOR_USERNAME) return jsonError('The owner account username is protected', 403)
      const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
      if (!USERNAME.test(username)) return jsonError('Usernames are 4–20 letters, numbers or underscores', 400)
      if (username === CREATOR_USERNAME) return jsonError('The owner username is reserved', 409)
      try {
        if (!(await renameUserAccount(id, username))) return jsonError('Account not found', 404)
      } catch (error) {
        if (error instanceof UsernameTakenError) return jsonError('That username is already taken', 409)
        throw error
      }
      await writeAdminAudit(access.userId, 'account.username_changed', id, username, { previousUsername: target.username })
      return NextResponse.json({ username })
    }

    case 'suspend': {
      if (target.id === access.userId || target.username === CREATOR_USERNAME) {
        return jsonError('The owner account cannot be suspended', 403)
      }
      if (target.suspendedAt !== null) return jsonError('Account is already suspended', 409)
      const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
      if (!reason || reason.length > 200) return jsonError('Provide a suspension reason of up to 200 characters', 400)
      if (!(await suspendUserAccount(id, reason))) return jsonError('Account could not be suspended', 404)
      await writeAdminAudit(access.userId, 'account.suspended', id, target.username, { reason })
      return NextResponse.json({ ok: true })
    }

    case 'restore': {
      if (target.username === CREATOR_USERNAME) return jsonError('The owner account cannot be suspended', 403)
      if (target.suspendedAt === null) return jsonError('Account is not suspended', 409)
      if (!(await restoreUserAccount(id))) return jsonError('Account could not be restored', 404)
      await writeAdminAudit(access.userId, 'account.restored', id, target.username)
      return NextResponse.json({ ok: true })
    }

    case 'delete': {
      if (target.id === access.userId || target.username === CREATOR_USERNAME) {
        return jsonError('The owner account cannot be deleted', 403)
      }
      try {
        await deleteUserMedia(id)
      } catch (error) {
        if (error instanceof UserMediaDeletionError) return jsonError(error.message, 503)
        throw error
      }
      if (!(await deleteUserAccount(id))) return jsonError('Account could not be deleted', 404)
      await writeAdminAudit(access.userId, 'account.deleted', id, target.username)
      return NextResponse.json({ ok: true })
    }

    case 'update-site': {
      try {
        const update = sanitizeSite(body.site)
        const site = await saveSite(id, update)
        if (!site) return jsonError('Poke Site not found', 404)
        await writeAdminAudit(access.userId, 'site.updated', id, target.username)
        return NextResponse.json({ site })
      } catch (error) {
        if (error instanceof ValidationError) return jsonError(error.message, 400)
        throw error
      }
    }

    case 'reset-site': {
      const site = await resetUserSite(id)
      if (!site) return jsonError('Poke Site not found', 404)
      await writeAdminAudit(access.userId, 'site.reset', id, target.username)
      return NextResponse.json({ site })
    }

    case 'grant-badge': {
      const badgeId = typeof body.badgeId === 'string' ? body.badgeId : ''
      if (!badgeId || badgeId.length > 60) return jsonError('Choose a valid custom badge', 400)
      const result = await grantCustomBadge(id, badgeId, access.userId)
      if (result === 'not_found') return jsonError('Account or custom badge not found', 404)
      if (result === 'granted') {
        await writeAdminAudit(access.userId, 'badge.awarded', id, target.username, { badgeId })
      }
      return NextResponse.json({ ok: true, alreadyEarned: result === 'already_earned' })
    }

    case 'revoke-badge': {
      const badgeId = typeof body.badgeId === 'string' ? body.badgeId : ''
      if (!badgeId || badgeId.length > 60) return jsonError('Choose a valid custom badge', 400)
      if (!(await revokeCustomBadge(id, badgeId))) return jsonError('Awarded custom badge not found', 404)
      await writeAdminAudit(access.userId, 'badge.revoked', id, target.username, { badgeId })
      return NextResponse.json({ ok: true })
    }

    default:
      return jsonError('Unknown admin action', 400)
  }
}
