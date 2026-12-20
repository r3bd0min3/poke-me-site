import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/server/auth'
import { resolveMedia } from '@/lib/server/storage'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const result = await resolveMedia(id)
  if (!result) return jsonError('Not found', 404)

  if (result.kind === 'redirect') {
    return NextResponse.redirect(result.url, {
      status: 302,
      headers: { 'Cache-Control': 'public, max-age=86400' },
    })
  }
  return new Response(result.body as BodyInit, {
    headers: {
      'Content-Type': result.type,
      'Content-Length': String(result.body.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
