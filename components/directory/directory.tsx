'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDeferredValue, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useUI } from '@/components/app-providers'
import { TopBar } from '@/components/top-bar'
import { SearchFilterBar, type FandomSuggestion, type Filters, EMPTY_FILTERS } from '@/components/directory/search-filter-bar'
import { SiteCard } from '@/components/directory/site-card'
import { useDirectory, useMe, useRecentSites } from '@/hooks/use-data'
import { canonicalSexuality, COMMON_LANGUAGES, matchesQuery } from '@/lib/site-utils'

export function Directory() {
  const router = useRouter()
  const { me, isLoading: isMeLoading } = useMe()
  const { openAuth, startGuestDemo } = useUI()
  const { sites, isLoading, error: directoryError } = useDirectory()
  const { sites: recentSites, isLoading: recentLoading, error: recentError } = useRecentSites()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const deferredQuery = useDeferredValue(query)

  const others = useMemo(() => sites.filter((s) => s.userId !== me?.id), [sites, me?.id])
  const mine = sites.find((s) => s.userId === me?.id)
  const ownSiteCount = Number(Boolean(me))

  const fandomOptions = useMemo(() => {
    const suggestions = new Map<string, FandomSuggestion>()
    for (const site of others) {
      const seen = new Set<string>()
      for (const fandom of site.fandoms) {
        const value = fandom.trim()
        const key = value.toLowerCase()
        if (!key || seen.has(key)) continue
        seen.add(key)
        const existing = suggestions.get(key)
        if (existing) existing.accountCount += 1
        else suggestions.set(key, { value, accountCount: 1 })
      }
    }
    return [...suggestions.values()].sort(
      (a, b) => b.accountCount - a.accountCount || a.value.localeCompare(b.value),
    )
  }, [others])
  const languageOptions = useMemo(
    () => [...new Set([...COMMON_LANGUAGES, ...others.flatMap((s) => s.languages ?? [])])].sort(),
    [others],
  )
  function createDemoSite() {
    try {
      const demo = startGuestDemo()
      router.push(`/u/${demo.user.username}?edit=1`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not start the local demo.')
    }
  }

  const results = useMemo(
    () =>
      others.filter((s) => {
        if (!matchesQuery(s.searchText, deferredQuery)) return false
        if (filters.sexuality) {
          const matches = canonicalSexuality(s.sexuality) === filters.sexuality
          if (filters.excludeSexuality ? matches : !matches) return false
        }
        const fandomQuery = filters.fandom.trim().toLowerCase()
        if (fandomQuery) {
          const matches = s.fandoms.some((fandom) => fandom.toLowerCase().includes(fandomQuery))
          if (filters.excludeFandom ? matches : !matches) return false
        }
        if (filters.language) {
          const matches = (s.languages ?? []).includes(filters.language)
          if (filters.excludeLanguage ? matches : !matches) return false
        }
        if (filters.mbti) {
          const matches = s.mbti === filters.mbti
          if (filters.excludeMbti ? matches : !matches) return false
        }
        if (filters.minAge && (s.age == null || s.age < filters.minAge)) return false
        if (filters.maxAge && (s.age == null || s.age > filters.maxAge)) return false
        if (filters.pokedMe && s.pokeStatus !== 'received') return false
        return true
      }),
    [others, deferredQuery, filters],
  )

  return (
    <div className="min-h-dvh polka">
      <TopBar>
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          filters={filters}
          onFiltersChange={setFilters}
          fandomOptions={fandomOptions}
          languageOptions={languageOptions}
        />
      </TopBar>

      <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10">
        <section className="flex flex-col items-center gap-4 text-center">
          <p className="max-w-2xl rounded-xl border-2 border-border bg-card/80 px-5 py-3 text-sm leading-relaxed text-muted-foreground ink-shadow">
            Beta notice: Poke Me is still in beta. Some features may not work as expected, and full functionality isn&apos;t
            guaranteed yet. We&apos;re fixing things little by little. Thank you for being part of Poke Me and its evolution!
          </p>
          <h1 className="font-display text-6xl text-balance text-primary md:text-7xl">Poke Me!</h1>
          <p className="max-w-2xl rounded-2xl border-2 border-border bg-card px-6 py-4 text-lg leading-relaxed text-pretty ink-shadow">
            Build a little profile that feels like <em>you</em> — music, movies, stickers, colors — and when you find
            someone who shares your interests, <strong>poke them</strong>. Poke each other back and a chat unlocks.
          </p>
        </section>

        <section aria-labelledby="sites-heading" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="sites-heading" className="font-display text-2xl">
              Poke Sites
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {isLoading || isMeLoading
                ? 'Loading…'
                : `${results.length + ownSiteCount} of ${Math.max(1, others.length + ownSiteCount)} shown`}
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            <li>
              {me ? (
                <Link
                  href={`/u/${me.username}?edit=1`}
                  className="flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center transition-transform hover:-translate-y-1 ink-shadow"
                >
                  <img src={mine?.avatar || me.avatar || '/placeholder.svg'} alt="" className="size-16 rounded-full border-2 border-border object-cover" />
                  <span className="font-display text-lg">Edit my Poke Site</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={createDemoSite}
                  className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card/60 p-4 transition-transform hover:-translate-y-1"
                >
                  <Plus className="size-16 stroke-[1.5]" aria-hidden />
                  <span className="font-display text-lg">Try the site editor</span>
                  <span className="text-sm text-muted-foreground">No login or sign-up</span>
                </button>
              )}
            </li>
            {results.map((site) => (
              <li key={site.userId}>
                <SiteCard site={site} query={deferredQuery} />
              </li>
            ))}
          </ul>
          {directoryError && (
            <p role="alert" className="py-4 text-center text-sm text-destructive">
              Could not load Poke Sites: {directoryError.message}
            </p>
          )}
          {!isLoading && !directoryError && results.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              Nobody matches that yet. Try another keyword or clear filters.
            </p>
          )}
        </section>

        <section aria-labelledby="discover-heading" className="flex flex-col gap-4 rounded-2xl border-2 border-border bg-card/70 p-5 ink-shadow">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="discover-heading" className="font-display text-2xl">Discover New Poke Sites!</h2>
            <p className="text-sm text-muted-foreground">New profiles, refreshed about once a minute.</p>
          </div>
          {recentLoading ? (
            <p className="text-sm text-muted-foreground">Finding the newest Poke Sites…</p>
          ) : recentError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load new Poke Sites: {recentError.message}
            </p>
          ) : recentSites.length > 0 ? (
            <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
              {recentSites.map((site) => (
                <li key={site.userId}>
                  <SiteCard site={site} query="" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No new Poke Sites to discover yet.</p>
          )}
        </section>

        <footer className="mx-auto max-w-2xl rounded-xl border-2 border-border bg-card px-6 py-4 text-center text-sm leading-relaxed text-muted-foreground">
          <p>
            Poke Me! is a constant work in progress made by just one person. It&apos;s a space to make friends — it does
            not encourage harassment. Chat is <strong className="text-foreground">not moderated</strong>, is{' '}
            <strong className="text-foreground">text only (no file attachments)</strong>, and you can block anyone at
            any time, which hides you from each other completely.
          </p>
        </footer>
      </main>
    </div>
  )
}
