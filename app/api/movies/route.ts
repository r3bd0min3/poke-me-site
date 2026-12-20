import { NextResponse } from 'next/server'
import { clientIp, hashSubject, limit } from '@/lib/server/rate-limit'
import type { MovieResult } from '@/lib/types'

interface OmdbSearchItem {
  Title: string
  Year: string
  imdbID: string
  Type: string
  Poster: string
}

export async function GET(request: Request) {
  const apiKey = process.env.OMDB_API_KEY
  if (!apiKey) return NextResponse.json({ configured: false, results: [] })

  const tooMany = await limit(['movieSearch'], hashSubject(clientIp(request)))
  if (tooMany) return tooMany

  const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100) ?? ''
  if (q.length < 2) return NextResponse.json({ configured: true, results: [] })

  const url = new URL('https://www.omdbapi.com/')
  url.searchParams.set('apikey', apiKey)
  url.searchParams.set('s', q)
  try {
    const response = await fetch(url, { next: { revalidate: 3600 } })
    const data = (await response.json()) as { Search?: OmdbSearchItem[]; Error?: string }
    const results: MovieResult[] = (data.Search ?? []).slice(0, 10).map((item) => ({
      imdbID: item.imdbID,
      title: item.Title,
      year: item.Year,
      kind: item.Type,
      poster: item.Poster?.startsWith('https://') ? item.Poster : '',
    }))
    return NextResponse.json({ configured: true, results, error: results.length ? null : (data.Error ?? null) })
  } catch {
    return NextResponse.json({ configured: true, results: [], error: 'Movie search is unavailable right now' }, { status: 502 })
  }
}
