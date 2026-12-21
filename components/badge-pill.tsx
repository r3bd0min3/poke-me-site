import Link from 'next/link'
import { BadgeCheck, Sparkles } from 'lucide-react'
import { BADGE_RARITY_COLORS } from '@/lib/badges'
import type { BadgeDefinition } from '@/lib/types'

export function BadgePill({ badge }: { badge: BadgeDefinition }) {
  const colors = BADGE_RARITY_COLORS[badge.rarity]
  return (
    <Link
      href="/badges"
      title={`${badge.title}: ${badge.description}`}
      aria-label={`${badge.title}. ${badge.description} Open Badge Collection.`}
      className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] leading-none font-bold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{ background: colors.background, borderColor: colors.border, color: colors.text }}
    >
      {badge.verified ? <BadgeCheck className="size-3.5 shrink-0" aria-hidden /> : <Sparkles className="size-3 shrink-0" aria-hidden />}
      <span>{badge.title}</span>
    </Link>
  )
}
