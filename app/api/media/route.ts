import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { saveMedia } from '@/lib/server/storage'
import { MAX_AUDIO_MB, MAX_IMAGE_MB, newId } from '@/lib/site-utils'

const MB = 1024 * 1024
const KINDS = {
  image: { max: MAX_IMAGE_MB * MB, types: ['image/png', 'image/jpeg', 'image/gif'] },
  audio: { max: MAX_AUDIO_MB * MB, types: ['audio/mpeg', 'audio/mp3'] },
  video: { max: 4 * MB, types: ['video/mp4', 'video/webm'] },
} as const

function sniff(bytes: Uint8Array): string | null {
  const b = (i: number) => bytes[i]
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return 'image/png'
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg'
  if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x38) return 'image/gif'
  if (b(0) === 0x49 && b(1) === 0x44 && b(2) === 0x33) return 'audio/mpeg'
  if (b(0) === 0xff && (b(1) & 0xe0) === 0xe0) return 'audio/mpeg'
  if (b(0) === 0x1a && b(1) === 0x45 && b(2) === 0xdf && b(3) === 0xa3) return 'video/webm'
  if (b(4) === 0x66 && b(5) === 0x74 && b(6) === 0x79 && b(7) === 0x70) return 'video/mp4'
  return null
}

export async function POST(request: Request) {
  const userId = await getSessionUserId()
  if (!userId) return jsonError('Log in to upload', 401)
  const tooMany = await limit(['upload', 'uploadDay'], userId)
  if (tooMany) return tooMany
  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  const requestedKind = form?.get('kind')
  const kind = requestedKind === 'audio' || requestedKind === 'video' ? requestedKind : 'image'
  if (!(file instanceof File)) return jsonError('No file received', 400)

  const rule = KINDS[kind]
  if (file.size > rule.max) return jsonError(`File is too big (max ${rule.max / MB} MB)`, 413)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const detected = sniff(bytes)
  if (!detected || !(rule.types as readonly string[]).includes(detected)) {
    return jsonError(
      kind === 'audio'
        ? 'Only MP3 files are supported'
        : kind === 'video'
          ? 'Only MP4 and WebM videos are supported'
          : 'Only PNG, JPG and GIF images are supported',
      415,
    )
  }

  const id = newId('f')
  await saveMedia(id, userId, detected, bytes)
  return NextResponse.json({ url: `/api/media/${id}` })
}
