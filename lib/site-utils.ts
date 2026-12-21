import type { FontKey, PokeSite, Theme } from './types'

export const BIO_LIMIT = 700

/** Youngest age allowed on Poke Me. */
export const MIN_AGE = 13
/** Pokes between someone at MIN_AGE and someone this old or older trigger a warning. */
export const ADULT_WARNING_AGE = 17
export const MBTI_TYPES = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
] as const
export const SEXUALITY_OPTIONS = [
  'Aromantic',
  'Asexual',
  'Bisexual',
  'Demisexual',
  'Gay',
  'Graysexual',
  'Lesbian',
  'Omnisexual',
  'Pansexual',
  'Polysexual',
  'Queer',
  'Questioning',
  'Straight / heterosexual',
  'Prefer not to say',
] as const

export const SEXUALITY_FLAG_DESIGNS = [
  { key: 'rainbow', label: 'Rainbow pride', colors: ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'] },
  { key: 'aromantic', label: 'Aromantic', colors: ['#3da542', '#a8d47a', '#ffffff', '#a9a9a9', '#000000'] },
  { key: 'asexual', label: 'Asexual', colors: ['#000000', '#a3a3a3', '#ffffff', '#800080'] },
  { key: 'bisexual', label: 'Bisexual', colors: ['#d60270', '#9b4f96', '#0038a8'] },
  { key: 'demisexual', label: 'Demisexual', colors: ['#000000', '#696969', '#ffffff', '#800080'] },
  { key: 'gay', label: 'Gay / MLM', colors: ['#078d70', '#26ceaa', '#98e8c1', '#ffffff', '#7bade2', '#5049cc', '#3d1a78'] },
  { key: 'graysexual', label: 'Graysexual', colors: ['#740194', '#aeb2aa', '#ffffff', '#aeb2aa', '#740194'] },
  { key: 'lesbian', label: 'Lesbian / WLW', colors: ['#d52d00', '#ef7627', '#ff9a56', '#ffffff', '#d162a4', '#b55690', '#a30262'] },
  { key: 'omnisexual', label: 'Omnisexual', colors: ['#ff9bce', '#ff53bf', '#200044', '#6760fe', '#8ea6ff'] },
  { key: 'pansexual', label: 'Pansexual', colors: ['#ff218c', '#ffd800', '#21b1ff'] },
  { key: 'polysexual', label: 'Polysexual', colors: ['#f714ba', '#01d66a', '#1594f6'] },
  { key: 'queer', label: 'Queer', colors: ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'] },
  { key: 'transgender', label: 'Transgender', colors: ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'] },
  { key: 'nonbinary', label: 'Non-binary', colors: ['#fff430', '#ffffff', '#9c59d1', '#000000'] },
  { key: 'genderfluid', label: 'Genderfluid', colors: ['#ff75a2', '#ffffff', '#be18d6', '#000000', '#333ebd'] },
] as const

const SEXUALITY_FLAG_BY_NAME: Record<string, string | null> = {
  Aromantic: 'aromantic',
  Asexual: 'asexual',
  Bisexual: 'bisexual',
  Demisexual: 'demisexual',
  Gay: 'gay',
  Graysexual: 'graysexual',
  Lesbian: 'lesbian',
  Omnisexual: 'omnisexual',
  Pansexual: 'pansexual',
  Polysexual: 'polysexual',
  Queer: 'queer',
  Questioning: null,
  'Straight / heterosexual': null,
  Straight: null,
  'Prefer not to say': null,
}

export function canonicalSexuality(value: string): string {
  return value === 'Straight' ? 'Straight / heterosexual' : value
}

export function sexualityLabel(value: string): string {
  const sexuality = canonicalSexuality(value)
  if (sexuality === 'Gay') return 'Gay / MLM'
  if (sexuality === 'Lesbian') return 'Lesbian / WLW'
  return sexuality
}

export function isStandardSexuality(value: string): boolean {
  return SEXUALITY_OPTIONS.includes(canonicalSexuality(value) as (typeof SEXUALITY_OPTIONS)[number])
}

export function sexualityFlagKey(value: string, customFlag = 'rainbow'): string | null {
  if (!value) return null
  const standardFlag = SEXUALITY_FLAG_BY_NAME[canonicalSexuality(value)]
  if (standardFlag !== undefined) return standardFlag
  return SEXUALITY_FLAG_DESIGNS.some((flag) => flag.key === customFlag) ? customFlag : 'rainbow'
}

export const COMMON_LANGUAGES = [
  'American Sign Language (ASL)',
  'Arabic',
  'Bengali',
  'British Sign Language (BSL)',
  'Chinese (Cantonese)',
  'Chinese (Mandarin)',
  'Dutch',
  'English',
  'French',
  'German',
  'Greek',
  'Gujarati',
  'Hindi',
  'Indonesian',
  'Italian',
  'Japanese',
  'Javanese',
  'Korean',
  'Malay',
  'Marathi',
  'Persian (Farsi)',
  'Polish',
  'Portuguese',
  'Punjabi',
  'Russian',
  'Spanish',
  'Swahili',
  'Tagalog / Filipino',
  'Tamil',
  'Telugu',
  'Thai',
  'Turkish',
  'Ukrainian',
  'Urdu',
  'Vietnamese',
] as const

export type AgeGap = 'minor_to_older' | 'older_to_minor'

/** Returns which warning (if any) applies when `fromAge` pokes `toAge`. Missing ages never warn. */
export function ageGap(fromAge: number | null, toAge: number | null): AgeGap | null {
  if (fromAge == null || toAge == null) return null
  if (fromAge <= MIN_AGE && toAge >= ADULT_WARNING_AGE) return 'minor_to_older'
  if (fromAge >= ADULT_WARNING_AGE && toAge <= MIN_AGE) return 'older_to_minor'
  return null
}

export const MAX_OVERLAYS = 12

/** Upload limits. Kept under Vercel's ~4.5 MB request-body cap for serverless functions. */
export const MAX_IMAGE_MB = 4
export const MAX_AUDIO_MB = 4

export const FONT_OPTIONS: { key: FontKey; label: string; css: string }[] = [
  { key: 'clean', label: 'Clean', css: 'var(--font-dm-sans), sans-serif' },
  { key: 'cute', label: 'Cute', css: 'var(--font-cherry), cursive' },
  { key: 'retro', label: 'Retro', css: 'var(--font-space-mono), monospace' },
  { key: 'serif', label: 'Serif', css: 'var(--font-lora), serif' },
  { key: 'pixel', label: 'Pixel', css: 'var(--font-vt323), monospace' },
  { key: 'handwritten', label: 'Handwritten', css: 'var(--font-caveat), cursive' },
]

export function fontCss(key: FontKey): string {
  return FONT_OPTIONS.find((f) => f.key === key)?.css ?? FONT_OPTIONS[0].css
}

export const DEFAULT_THEME: Theme = {
  background: '#fdeef3',
  card: '#ffffff',
  border: '#2a1420',
  text: '#2a1420',
  font: 'clean',
}

const HEX = /^#[0-9a-f]{6}$/i
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value)
}

export function extractYouTubeId(input: string): string | null {
  const raw = input.trim()
  if (/^[\w-]{11}$/.test(raw)) return raw
  try {
    const url = new URL(raw)
    const host = url.hostname.replace(/^www\.|^m\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else {
        const match = url.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/)
        id = match?.[2] ?? null
      }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

export function extractSpotifyTrackId(input: string): string | null {
  const raw = input.trim()
  if (/^[a-zA-Z0-9]{22}$/.test(raw)) return raw
  const spotifyUri = raw.match(/^spotify:track:([a-zA-Z0-9]{22})$/)
  if (spotifyUri) return spotifyUri[1]

  try {
    const url = new URL(raw)
    if (url.hostname.replace(/^www\./, '') !== 'open.spotify.com') return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (/^intl-[a-z]{2}(?:-[a-z]{2})?$/i.test(parts[0] ?? '')) parts.shift()
    if (parts[0] === 'embed') parts.shift()
    const trackId = parts[0] === 'track' ? parts[1] : null
    return trackId && /^[a-zA-Z0-9]{22}$/.test(trackId) ? trackId : null
  } catch {
    return null
  }
}

/** Every piece of text on a site, used by the directory search. */
export function buildSearchText(site: PokeSite): string {
  const parts: string[] = [
    site.username,
    site.displayName,
    site.bio,
    site.age != null ? String(site.age) : '',
    site.pronouns,
    isStandardSexuality(site.sexuality) ? site.sexuality : '',
    site.mbti,
    ...site.languages,
    ...site.fandoms,
    ...site.tags,
    ...site.socials.map((s) => s.label),
    ...site.otherLinks.map((link) => link.label),
  ]
  for (const overlay of site.overlays ?? []) parts.push(overlay.alt)
  for (const block of site.blocks) {
    if (block.type === 'text') parts.push(block.content)
    if (block.type === 'sticker') parts.push(block.alt)
    if (block.type === 'music') parts.push(block.title)
    if (block.type === 'shelf') {
      parts.push(block.heading)
      for (const item of block.items) parts.push(item.title, item.year, item.kind)
    }
  }
  return parts.filter(Boolean).join(' \n ').toLowerCase()
}

/**
 * Each query term must start a word in the index (so "bi" finds "bisexual"
 * but not "hobbies"); longer terms may also match anywhere.
 */
export function matchesQuery(searchText: string, query: string): boolean {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  const words = searchText.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return terms.every((term) => {
    const cleaned = term.replace(/[^\p{L}\p{N}]+/gu, '')
    if (!cleaned) return true
    if (words.some((w) => w.startsWith(cleaned))) return true
    return cleaned.length >= 4 && searchText.includes(term)
  })
}

export function newId(prefix = 'b'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`
}
