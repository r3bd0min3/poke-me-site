import { buildSearchText, DEFAULT_THEME, newId } from '@/lib/site-utils'
import type { EditableSite, PokeSite, PublicUser, SitePreview } from '@/lib/types'

export const LOCAL_DEMO_STORAGE_KEY = 'poke-me-local-demo'

export interface LocalDemo {
  user: PublicUser
  site: PokeSite
}

export function createLocalDemo(): LocalDemo {
  const username = newId('demo').toLowerCase()
  const user: PublicUser = {
    id: 'local-demo',
    username,
    displayName: 'Your demo site',
    avatar: '',
    isDemo: true,
  }
  const site: PokeSite = {
    userId: user.id,
    username,
    displayName: user.displayName,
    avatar: '',
    bio: '',
    age: null,
    pronouns: '',
    sexuality: '',
    sexualityFlag: 'rainbow',
    customSexualityImage: '',
    showSexualityFlag: true,
    showPokeCount: true,
    commentsEnabled: false,
    languages: [],
    mbti: '',
    avatarShape: 'circle',
    fandoms: [],
    tags: [],
    socials: [],
    otherLinks: [],
    displayBadges: [],
    theme: { ...DEFAULT_THEME },
    blocks: [
      {
        id: newId(),
        type: 'text',
        width: 6,
        content: 'hi! this is my free edit tab ♡',
        font: 'cute',
        size: 'lg',
        align: 'center',
      },
    ],
    overlays: [],
    updatedAt: Date.now(),
  }
  return { user, site }
}

export function toLocalDemoPreview({ site }: LocalDemo): SitePreview {
  return {
    userId: site.userId,
    username: site.username,
    displayName: site.displayName,
    avatar: site.avatar,
    bioSnippet: site.bio.slice(0, 120),
    age: site.age,
    sexuality: site.sexuality,
    languages: site.languages,
    mbti: site.mbti,
    avatarShape: site.avatarShape,
    fandoms: site.fandoms,
    tags: site.tags,
    theme: site.theme,
    searchText: buildSearchText(site),
    pokeStatus: 'self',
  }
}

export function updateLocalDemo(demo: LocalDemo, update: EditableSite): LocalDemo {
  const site: PokeSite = { ...demo.site, ...structuredClone(update), updatedAt: Date.now() }
  return {
    user: { ...demo.user, displayName: site.displayName, avatar: site.avatar },
    site,
  }
}
