import { NextResponse } from 'next/server'
import { getSessionUserId, jsonError } from '@/lib/server/auth'
import { limit } from '@/lib/server/rate-limit'
import { createPost, listPosts } from '@/lib/server/store'

const POST_LIMIT = 1000

function boundedAge(value: string | null): number | undefined {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 13 && parsed <= 120 ? parsed : undefined
}

export async function GET(request: Request) {
  const viewerId = await getSessionUserId()
  const params = new URL(request.url).searchParams
  const requestedScope = params.get('scope')
  const scope = requestedScope === 'mine' || requestedScope === 'nuzzled' ? requestedScope : 'feed'
  if (scope !== 'feed' && !viewerId) return NextResponse.json({ posts: [] })

  const filters = {
    scope,
    focusId: scope === 'mine' ? params.get('focus')?.slice(0, 100) || undefined : undefined,
    sexuality: params.get('sexuality')?.slice(0, 80) || undefined,
    excludeSexuality: params.get('excludeSexuality') === 'true',
    fandom: params.get('fandom')?.slice(0, 80) || undefined,
    excludeFandom: params.get('excludeFandom') === 'true',
    language: params.get('language')?.slice(0, 80) || undefined,
    excludeLanguage: params.get('excludeLanguage') === 'true',
    mbti: params.get('mbti')?.slice(0, 4) || undefined,
    excludeMbti: params.get('excludeMbti') === 'true',
    minAge: boundedAge(params.get('minAge')),
    maxAge: boundedAge(params.get('maxAge')),
    pokedMe: params.get('pokedMe') === 'true',
    onlyMutual: params.get('onlyMutual') === 'true',
  } as const
  return NextResponse.json({ posts: await listPosts(viewerId, filters) })
}

export async function POST(request: Request) {
  const authorId = await getSessionUserId()
  if (!authorId) return jsonError('Log in to make a post', 401)
  const tooMany = await limit(['post', 'postDay'], authorId)
  if (tooMany) return tooMany

  const body = (await request.json().catch(() => null)) as { text?: unknown; mediaUrl?: unknown } | null
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const mediaUrl = typeof body?.mediaUrl === 'string' ? body.mediaUrl : null
  if (text.length > POST_LIMIT) return jsonError(`Posts must be ${POST_LIMIT} characters or fewer`, 400)
  if (!text && !mediaUrl) return jsonError('Write something or attach a photo or video first', 400)
  const postId = await createPost(authorId, text, mediaUrl)
  if (!postId) return jsonError('The selected media could not be attached to this post', 400)
  return NextResponse.json({ postId })
}
