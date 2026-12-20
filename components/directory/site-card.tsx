import Link from 'next/link'
import { fontCss } from '@/lib/site-utils'
import type { SitePreview } from '@/lib/types'

const STATUS_LABEL: Record<string, string> = {
  sent: 'You poked',
  received: 'Poked you!',
  mutual: 'Mutual',
}

/** Finds the first spot in the indexed text that matched, to show why a card is here. */
function matchHint(site: SitePreview, query: string): string | null {
  const term = query.trim().toLowerCase().split(/\s+/)[0]
  if (!term || term.length < 2) return null
  const text = site.searchText.replace(/\s*\n\s*/g, ' · ')
  const idx = text.search(new RegExp(`(^|[^\\p{L}\\p{N}])${term.replace(/[^\p{L}\p{N}]/gu, '')}`, 'u'))
  if (idx < 0) return null
  const start = Math.max(0, idx - 20)
  return `${start > 0 ? '…' : ''}${text.slice(start, idx + 50).trim()}…`
}

export function SiteCard({ site, query }: { site: SitePreview; query: string }) {
  const { theme } = site
  const hint = matchHint(site, query)
  const status = STATUS_LABEL[site.pokeStatus]

  return (
    <Link
      href={`/u/${site.username}`}
      className="group flex aspect-[3/4] flex-col gap-3 overflow-hidden rounded-2xl border-2 p-4 transition-transform hover:-translate-y-1 focus-visible:-translate-y-1"
      style={{
        background: theme.background,
        borderColor: theme.border,
        color: theme.text,
        boxShadow: `4px 4px 0 0 ${theme.border}`,
        fontFamily: fontCss(theme.font),
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <img
          src={site.avatar || '/placeholder.svg'}
          alt=""
          className={`size-14 border-2 object-cover ${site.avatarShape === 'square' ? 'rounded-lg' : 'rounded-full'}`}
          style={{ borderColor: theme.border }}
        />
        {status && (
          <span
            className="rounded-full border-2 px-2 py-0.5 text-[11px] font-bold"
            style={{ borderColor: theme.border, background: theme.card }}
          >
            {status}
          </span>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 rounded-xl border-2 p-3" style={{ background: theme.card, borderColor: theme.border }}>
        <p className="truncate text-lg leading-tight font-bold">{site.displayName}</p>
        <p className="truncate text-xs opacity-75">
          @{site.username}
          {site.age != null && ` · ${site.age}`}
          {site.sexuality && ` · ${site.sexuality}`}
        </p>
        <p className="line-clamp-3 text-sm leading-relaxed opacity-90">{hint ?? site.bioSnippet}</p>
        {(site.mbti || site.languages?.length > 0) && <p className="truncate text-[11px] opacity-75">{[site.mbti, ...(site.languages ?? []).slice(0, 2)].filter(Boolean).join(' · ')}</p>}
        {site.fandoms.length > 0 && (
          <p className="mt-auto truncate text-xs font-semibold">{site.fandoms.slice(0, 3).join(' · ')}</p>
        )}
      </div>
    </Link>
  )
}
