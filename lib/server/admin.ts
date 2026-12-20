import 'server-only'
import type { NextResponse } from 'next/server'
import { CREATOR_USERNAME } from '@/lib/badges'
import { getSessionUserId, jsonError } from './auth'
import { getUserById } from './store'

export async function requireOwner(): Promise<{ userId: string } | { response: NextResponse }> {
  const userId = await getSessionUserId()
  if (!userId) return { response: jsonError('Log in to access owner tools', 401) }
  const user = await getUserById(userId)
  if (!user || user.isDemo || user.username !== CREATOR_USERNAME) {
    return { response: jsonError('Owner access required', 403) }
  }
  return { userId }
}
