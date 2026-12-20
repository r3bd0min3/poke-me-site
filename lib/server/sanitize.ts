import 'server-only'
import {
  BIO_LIMIT,
  FONT_OPTIONS,
  MAX_OVERLAYS,
  MBTI_TYPES,
  MIN_AGE,
  SEXUALITY_FLAG_DESIGNS,
  extractSpotifyTrackId,
  extractYouTubeId,
  isHexColor,
  newId,
} from '../site-utils'
import type { Block, BlockWidth, EditableSite, FontKey, Overlay, PlaylistTrack, ShelfItem, SocialLink, Theme } from '../types'

const FONT_KEYS = new Set(FONT_OPTIONS.map((f) => f.key))
const WIDTHS = new Set<BlockWidth>([2, 3, 4, 6])
const MAX_BLOCKS = 40

class ValidationError extends Error {}
export { ValidationError }

function str(value: unknown, max: number, field: string): string {
  if (value == null) return ''
  if (typeof value !== 'string') throw new ValidationError(`${field} must be text`)
  if (value.length > max) throw new ValidationError(`${field} is too long (max ${max})`)
  return value
}

function linkList(value: unknown, field: string): SocialLink[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, 10).map((item) => {
    const link = (item ?? {}) as Record<string, unknown>
    const label = str(link.label, 60, `${field} link label`).trim()
    if (!label) throw new ValidationError(`Every ${field.toLowerCase()} link needs a label`)
    return { label, url: safeLink(link.url) }
  })
}

function font(value: unknown): FontKey {
  return FONT_KEYS.has(value as FontKey) ? (value as FontKey) : 'clean'
}

/** Only allow our own uploads, bundled demo assets, or https images. */
function safeAssetUrl(value: unknown, field: string): string {
  const url = str(value, 2048, field).trim()
  if (!url) return ''
  if (/^\/api\/media\/[\w-]+$/.test(url) || /^\/demo\/[\w.-]+$/.test(url)) return url
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:') return parsed.toString()
  } catch {}
  throw new ValidationError(`${field} must be an uploaded file or an https:// link`)
}

function safeLink(value: unknown): string {
  const url = str(value, 512, 'Social link').trim()
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString()
  } catch {}
  throw new ValidationError('Social links must start with https://')
}

function stringList(value: unknown, maxItems: number, maxLen: number, field: string): string[] {
  if (!Array.isArray(value)) return []
  return value
    .slice(0, maxItems)
    .map((v) => str(v, maxLen, field).trim())
    .filter(Boolean)
}

function theme(value: unknown): Theme {
  const t = (value ?? {}) as Record<string, unknown>
  for (const key of ['background', 'card', 'border', 'text'] as const) {
    if (!isHexColor(t[key])) throw new ValidationError(`Theme ${key} must be a hex color`)
  }
  return {
    background: t.background as string,
    card: t.card as string,
    border: t.border as string,
    text: t.text as string,
    font: font(t.font),
  }
}

function shelfItem(value: unknown): ShelfItem {
  const v = (value ?? {}) as Record<string, unknown>
  const title = str(v.title, 160, 'Title').trim()
  if (!title) throw new ValidationError('Every shelf item needs a title')
  return {
    id: typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : newId('s'),
    title,
    year: str(v.year, 16, 'Year'),
    poster: safeAssetUrl(v.poster, 'Poster'),
    kind: str(v.kind, 20, 'Kind'),
  }
}

function playlistTrack(value: unknown): PlaylistTrack {
  const v = (value ?? {}) as Record<string, unknown>
  const raw = str(v.ref, 512, 'Playlist link').trim()
  const spotifyId = extractSpotifyTrackId(raw)
  if (spotifyId) {
    return {
      id: typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : newId('pt'),
      source: 'spotify',
      ref: spotifyId,
    }
  }
  const youtubeId = extractYouTubeId(raw)
  if (youtubeId) {
    return {
      id: typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : newId('pt'),
      source: 'youtube',
      ref: youtubeId,
    }
  }
  throw new ValidationError('Playlist tracks must be Spotify or YouTube links')
}

function playlistColor(value: unknown, fallback: string, field: string): string {
  if (value == null || value === '') return fallback
  if (!isHexColor(value)) throw new ValidationError(`${field} must be a hex color`)
  return value
}

function blockOf(value: unknown): Block {
  const v = (value ?? {}) as Record<string, unknown>
  const id = typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : newId()
  const width = WIDTHS.has(v.width as BlockWidth) ? (v.width as BlockWidth) : 6
  const height = ['short', 'tall'].includes(v.height as string) ? v.height as 'short' | 'tall' : 'auto'
  switch (v.type) {
    case 'text':
      return {
        id,
        width,
        height,
        type: 'text',
        content: str(v.content, 2000, 'Text box'),
        font: font(v.font),
        size: ['sm', 'md', 'lg', 'xl'].includes(v.size as string) ? (v.size as 'md') : 'md',
        align: ['left', 'center', 'right'].includes(v.align as string) ? (v.align as 'left') : 'left',
      }
    case 'sticker':
      return {
        id,
        width,
        height,
        type: 'sticker',
        src: safeAssetUrl(v.src, 'Sticker'),
        alt: str(v.alt, 140, 'Sticker description'),
        rotate: Math.max(-30, Math.min(30, Number(v.rotate) || 0)),
      }
    case 'music': {
      const source = v.source === 'mp3' || v.source === 'spotify' ? v.source : 'youtube'
      let ref = ''
      if (source === 'youtube') {
        const raw = str(v.ref, 512, 'YouTube link')
        ref = raw ? (extractYouTubeId(raw) ?? '') : ''
        if (raw && !ref) throw new ValidationError('That YouTube link could not be read')
      } else if (source === 'spotify') {
        const raw = str(v.ref, 512, 'Spotify track link')
        ref = raw ? (extractSpotifyTrackId(raw) ?? '') : ''
        if (raw && !ref) throw new ValidationError('That Spotify track link could not be read')
      } else {
        ref = str(v.ref, 512, 'MP3')
        if (ref && !/^\/api\/media\/[\w-]+$/.test(ref)) throw new ValidationError('MP3s must be uploaded')
      }
      const style = ['classic', 'vinyl', 'cassette', 'minimal', 'neon'].includes(v.style as string) ? v.style as import('../types').MusicStyle : 'classic'
      return { id, width, height, type: 'music', source, ref, title: str(v.title, 120, 'Track title'), style }
    }
    case 'playlist': {
      const tracks = Array.isArray(v.tracks) ? v.tracks : []
      if (tracks.length > 6) throw new ValidationError('A playlist can have at most 6 tracks')
      return {
        id,
        width,
        height,
        type: 'playlist',
        heading: str(v.heading, 80, 'Playlist heading').trim() || 'My playlist',
        tracks: tracks.map(playlistTrack),
        backgroundColor: playlistColor(v.backgroundColor, '#fff0f6', 'Playlist background'),
        textColor: playlistColor(v.textColor, '#52132f', 'Playlist text'),
        borderColor: playlistColor(v.borderColor, '#e45c91', 'Playlist border'),
      }
    }
    case 'shelf':
      return {
        id,
        width,
        height,
        type: 'shelf',
        heading: str(v.heading, 80, 'Shelf heading'),
        items: Array.isArray(v.items) ? v.items.slice(0, 24).map(shelfItem) : [],
      }
    default:
      throw new ValidationError('Unknown block type')
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}

function overlayOf(value: unknown): Overlay {
  const v = (value ?? {}) as Record<string, unknown>
  const src = safeAssetUrl(v.src, 'Overlay image')
  if (!src) throw new ValidationError('Every overlay needs an image')
  return {
    id: typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : newId('o'),
    src,
    alt: str(v.alt, 140, 'Overlay description'),
    x: Math.round(clamp(v.x, -20, 120, 50) * 100) / 100,
    y: Math.round(clamp(v.y, 0, 4000, 200)),
    width: Math.round(clamp(v.width, 3, 100, 20) * 100) / 100,
    rotation: Math.round(clamp(v.rotation, -180, 180, 0) * 10) / 10,
    opacity: Math.round(clamp(v.opacity, 0.1, 1, 1) * 100) / 100,
    layer: v.layer === 'back' ? 'back' : 'front',
    flip: v.flip === true,
  }
}

/** Builds a site update from an explicit allowlist of fields. */
export function sanitizeSite(input: unknown): EditableSite {
  const v = (input ?? {}) as Record<string, unknown>
  const displayName = str(v.displayName, 40, 'Display name').trim()
  if (!displayName) throw new ValidationError('Display name is required')

  let age: number | null = null
  if (v.age !== null && v.age !== undefined && v.age !== '') {
    const n = Number(v.age)
    if (!Number.isInteger(n) || n < MIN_AGE || n > 120) throw new ValidationError(`Age must be a whole number from ${MIN_AGE} to 120`)
    age = n
  }

  const socials = linkList(v.socials, 'Social')
  const otherLinks = linkList(v.otherLinks, 'Other')

  const blocks = Array.isArray(v.blocks) ? v.blocks : []
  if (blocks.length > MAX_BLOCKS) throw new ValidationError(`Max ${MAX_BLOCKS} blocks`)
  const sanitizedBlocks = blocks.map(blockOf)
  if (sanitizedBlocks.filter((block) => block.type === 'playlist').length > 1) {
    throw new ValidationError('Only one playlist box is allowed per Poke Site')
  }

  const overlays = Array.isArray(v.overlays) ? v.overlays : []
  if (overlays.length > MAX_OVERLAYS) throw new ValidationError(`Max ${MAX_OVERLAYS} overlay images`)

  const mbti = str(v.mbti, 4, 'MBTI').trim().toUpperCase()

  return {
    displayName,
    avatar: safeAssetUrl(v.avatar, 'Profile picture'),
    bio: str(v.bio, BIO_LIMIT, 'Bio'),
    age,
    pronouns: str(v.pronouns, 30, 'Pronouns').trim(),
    sexuality: str(v.sexuality, 30, 'Sexuality').trim(),
    sexualityFlag:
      typeof v.sexualityFlag === 'string' && SEXUALITY_FLAG_DESIGNS.some((flag) => flag.key === v.sexualityFlag)
        ? v.sexualityFlag
        : 'rainbow',
    customSexualityImage: safeAssetUrl(v.customSexualityImage, 'Custom sexuality image'),
    showSexualityFlag: v.showSexualityFlag !== false,
    showPokeCount: v.showPokeCount !== false,
    commentsEnabled: v.commentsEnabled === true,
    languages: stringList(v.languages, 12, 40, 'Language'),
    mbti: MBTI_TYPES.some((type) => type === mbti) ? mbti : '',
    avatarShape: v.avatarShape === 'square' ? 'square' : 'circle',
    fandoms: stringList(v.fandoms, 12, 40, 'Fandom'),
    tags: stringList(v.tags, 12, 30, 'Tag'),
    socials,
    otherLinks,
    displayBadges: stringList(v.displayBadges, 25, 60, 'Badge'),
    theme: theme(v.theme),
    blocks: sanitizedBlocks,
    overlays: overlays.map(overlayOf),
  }
}
