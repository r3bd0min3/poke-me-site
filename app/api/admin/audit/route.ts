import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/server/admin'
import { listAdminAudit } from '@/lib/server/store'

export async function GET() {
  const access = await requireOwner()
  if ('response' in access) return access.response
  return NextResponse.json({ entries: await listAdminAudit() })
}
