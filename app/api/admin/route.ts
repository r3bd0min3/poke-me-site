import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/server/admin'
import { jsonError } from '@/lib/server/auth'
import { listAdminUsers } from '@/lib/server/store'

export async function GET(request: Request) {
  const access = await requireOwner()
  if ('response' in access) return access.response
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? ''
  if (query.length > 80) return jsonError('Search text must be 80 characters or fewer', 400)
  return NextResponse.json({ users: await listAdminUsers(query) })
}
