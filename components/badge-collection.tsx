'use client'

import Link from 'next/link'
import { BadgeCheck, LockKeyhole, Sparkles } from 'lucide-react'
import useSWR from 'swr'
import { useState } from 'react'
import { toast } from 'sonner'
import { BadgePill } from '@/components/badge-pill'
import { Button } from '@/components/ui/button'
import { TopBar } from '@/components/top-bar'
import { useUI } from '@/components/app-providers'
import { useMe } from '@/hooks/use-data'
import { BADGE_RARITY_COLORS } from '@/lib/badges'
import { sendJSON } from '@/lib/api'
import type { BadgeCollectionEntry } from '@/lib/types'

interface BadgeResponse {
  badges: BadgeCollectionEntry[]
  displayBadges: string[]
}

const GROUPS: { kind: BadgeCollectionEntry['kind']; title: string; description: string }[] = [
  { kind: 'creator', title: 'Site recognition', description: 'Special recognition from Poke Me!' },
  { kind: 'beta', title: 'Beta badges', description: 'Badges for helping shape this version of the site.' },
  { kind: 'custom', title: 'Special awards', description: 'Custom badges awarded by the site owner.' },
  { kind: 'comments', title: 'Comment missions', description: 'Earn badges by leaving comments on Poke Sites.' },
  { kind: 'pokesGiven', title: 'Pokes given', description: 'Send pokes to unlock each milestone.' },
  { kind: 'pokesReceived', title: 'Pokes received', description: 'Receive pokes to unlock each milestone.' },
  { kind: 'nuzzlesGiven', title: 'Nuzzles given', description: 'Nuzzle posts to unlock each milestone.' },
  { kind: 'nuzzlesReceived', title: 'Nuzzles received', description: 'Receive Nuzzles on your posts to unlock each milestone.' },
]

export function BadgeCollection() {
  const { me, isLoading: userLoading } = useMe()
  const { openAuth } = useUI()
  const { data, error, isLoading, mutate } = useSWR<BadgeResponse>(
    me && me.id !== 'local-demo' ? `/api/badges?user=${encodeURIComponent(me.id)}` : null,
  )
  const [selection, setSelection] = useState<{ userId: string; badgeIds: string[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const displayedBadges = selection && selection.userId === me?.id ? selection.badgeIds : data?.displayBadges ?? []

  async function toggleBadge(badgeId: string) {
    if (!data || !me || saving) return
    const previous = displayedBadges
    const next = previous.includes(badgeId)
      ? previous.filter((id) => id !== badgeId)
      : [...previous, badgeId]
    setSelection({ userId: me.id, badgeIds: next })
    setSaving(true)
    try {
      const response = await sendJSON<{ displayBadges: string[] }>('/api/badges', { displayBadges: next }, 'PUT')
      setSelection({ userId: me.id, badgeIds: response.displayBadges })
      await mutate(
        {
          ...data,
          displayBadges: response.displayBadges,
          badges: data.badges.map((badge) => ({
            ...badge,
            displayed: badge.kind === 'creator' || response.displayBadges.includes(badge.id),
          })),
        },
        { revalidate: false },
      )
      toast.success('Badge display updated.')
    } catch (saveError) {
      setSelection({ userId: me.id, badgeIds: previous })
      toast.error(saveError instanceof Error ? saveError.message : 'Could not update badge display.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-dvh polka">
      <TopBar />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
        <header className="text-center">
          <p className="mb-1 text-xs font-bold tracking-[.25em] text-primary uppercase">Your milestones</p>
          <h1 className="font-display text-4xl">Badge Collection</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            Earn badges by being part of the Poke Me! community, then choose which ones appear under your name.
          </p>
        </header>

        <aside role="note" className="rounded-xl border-2 border-primary/40 bg-secondary px-4 py-3 text-center text-sm">
          Badges are under development and might not work as intended yet. More badges and new features are coming in future updates.
        </aside>

        {!me && !userLoading ? (
          <section className="rounded-xl border-2 border-border bg-card p-6 text-center ink-shadow">
            <p className="mb-4">Log in to track missions and choose which badges appear on your Poke Site.</p>
            <Button className="border-2 border-border" onClick={() => openAuth('login')}>Log in</Button>
          </section>
        ) : me?.id === 'local-demo' ? (
          <section className="rounded-xl border-2 border-border bg-card p-6 text-center ink-shadow">
            Badges are available for registered accounts, not local demo profiles.
          </section>
        ) : userLoading || isLoading ? (
          <p className="py-12 text-center text-muted-foreground">Loading your badges…</p>
        ) : error ? (
          <p role="alert" className="rounded-xl border-2 border-destructive bg-card p-4 text-center text-destructive">
            Could not load your badges: {error.message}
          </p>
        ) : (
          <>
            <section className="rounded-xl border-2 border-border bg-card p-4 ink-shadow">
              <h2 className="font-display text-xl">Show on your Poke Site</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose any earned badges to display under your display name. Your Verified Creator badge, if you have it, is always shown.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {data?.badges.filter((badge) => badge.earned).map((badge) => (
                  <div
                    key={badge.id}
                    className="flex items-center gap-2 rounded-lg border-2 border-border/20 bg-background px-2 py-2"
                    title={badge.description}
                  >
                    {badge.kind === 'creator' ? (
                      <BadgePill badge={badge} />
                    ) : (
                      <>
                        <BadgePill badge={badge} />
                        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={displayedBadges.includes(badge.id)}
                            onChange={() => void toggleBadge(badge.id)}
                            disabled={saving}
                            className="size-4 accent-primary"
                            aria-label={`Show ${badge.title} under my display name`}
                          />
                          Show
                        </label>
                      </>
                    )}
                  </div>
                ))}
                {data?.badges.every((badge) => !badge.earned) && (
                  <p className="text-sm text-muted-foreground">No badges unlocked yet. Start a mission below!</p>
                )}
              </div>
            </section>

            {GROUPS.map((group) => {
              const badges = data?.badges.filter((badge) => badge.kind === group.kind) ?? []
              if (badges.length === 0) return null
              return (
                <section key={group.kind} className="rounded-xl border-2 border-border bg-card p-4 ink-shadow">
                  <header className="mb-4">
                    <h2 className="font-display text-2xl">{group.title}</h2>
                    <p className="text-sm text-muted-foreground">{group.description}</p>
                  </header>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {badges.map((badge) => {
                      const colors = BADGE_RARITY_COLORS[badge.rarity]
                      const progress = badge.threshold
                        ? badge.earned
                          ? badge.threshold
                          : Math.min(badge.current, badge.threshold)
                        : badge.earned
                          ? 1
                          : 0
                      return (
                        <li
                          key={badge.id}
                          className={`flex min-w-0 flex-col gap-3 rounded-lg border-2 p-3 ${badge.earned ? '' : 'opacity-75'}`}
                          style={{
                            background: badge.earned ? colors.background : '#fffafb',
                            borderColor: colors.border,
                          }}
                        >
                          <div className="flex items-start gap-2">
                            {badge.earned ? (
                              <BadgeCheck className="mt-0.5 size-5 shrink-0" style={{ color: colors.text }} aria-label="Unlocked" />
                            ) : (
                              <LockKeyhole className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="Locked" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold" style={{ color: colors.text }}>{badge.title}</span>
                                {badge.verified && <Sparkles className="size-4" style={{ color: colors.text }} aria-label="Verified-style badge" />}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-foreground/80">{badge.description}</p>
                            </div>
                          </div>
                          {badge.threshold ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex justify-between gap-2 text-[11px] font-semibold">
                                <span>{badge.earned ? 'Unlocked' : 'Mission progress'}</span>
                                <span>{progress.toLocaleString()} / {badge.threshold.toLocaleString()}</span>
                              </div>
                              <progress
                                max={badge.threshold}
                                value={progress}
                                aria-label={`${badge.title} progress`}
                                className="h-2 w-full overflow-hidden rounded-full accent-primary"
                              />
                            </div>
                          ) : (
                            <p className="text-[11px] font-semibold">{badge.earned ? 'Unlocked' : 'Not unlocked'}</p>
                          )}
                          {badge.kind === 'creator' && (
                            <Link href="/u/rebdoomer" className="text-xs font-semibold underline underline-offset-2">
                              Visit the creator&apos;s Poke Site
                            </Link>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}
