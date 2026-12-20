'use client'

import Link from 'next/link'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { MBTI_TYPES } from '@/lib/site-utils'
import { HeartFlagPicker, STANDARD_SEXUALITY_CHOICES } from '@/components/sexuality-picker'

export interface Filters {
  sexuality: string
  fandom: string
  language: string
  mbti: string
  excludeSexuality: boolean
  excludeFandom: boolean
  excludeLanguage: boolean
  excludeMbti: boolean
  minAge: number | null
  maxAge: number | null
  pokedMe: boolean
}

export interface FandomSuggestion {
  value: string
  accountCount: number
}

export const EMPTY_FILTERS: Filters = {
  sexuality: '',
  fandom: '',
  language: '',
  mbti: '',
  excludeSexuality: false,
  excludeFandom: false,
  excludeLanguage: false,
  excludeMbti: false,
  minAge: null,
  maxAge: null,
  pokedMe: false,
}

interface Props {
  query: string
  onQueryChange: (q: string) => void
  filters: Filters
  onFiltersChange: (f: Filters) => void
  fandomOptions: FandomSuggestion[]
  languageOptions: string[]
}

const selectClass =
  'h-9 w-full rounded-md border-2 border-border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function SearchFilterBar({ query, onQueryChange, filters, onFiltersChange, fandomOptions, languageOptions }: Props) {
  const active =
    Number(Boolean(filters.sexuality)) +
    Number(Boolean(filters.fandom.trim())) +
    Number(Boolean(filters.language)) +
    Number(Boolean(filters.mbti)) +
    Number(filters.minAge != null || filters.maxAge != null) +
    Number(filters.pokedMe)
  const set = (patch: Partial<Filters>) => onFiltersChange({ ...filters, ...patch })
  const toAge = (v: string) => (v === '' ? null : Math.max(13, Math.min(120, Number(v))))

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <label htmlFor="site-search" className="sr-only">
          Search Poke Sites
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id="site-search"
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search bios, fandoms, movies, songs…"
          className="h-9 rounded-full border-2 bg-card pl-9"
        />
      </div>
      <Popover>
        <PopoverTrigger
          render={
            <Button variant="outline" className="h-9 border-2 bg-card">
              <SlidersHorizontal data-icon="inline-start" />
              Filter{active > 0 && ` (${active})`}
            </Button>
          }
        />
        <PopoverContent align="end" className="flex max-h-[80vh] w-72 flex-col gap-4 overflow-y-auto border-2 border-border ink-shadow">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="f-sex">Sexuality</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={filters.excludeSexuality}
                  disabled={!filters.sexuality}
                  onChange={(e) => set({ excludeSexuality: e.target.checked })}
                />
                Exclude selected
              </label>
            </div>
            <HeartFlagPicker
              id="f-sex"
              ariaLabel="Sexuality"
              value={filters.sexuality}
              options={STANDARD_SEXUALITY_CHOICES}
              emptyLabel="Any"
              onChange={(sexuality) =>
                set({ sexuality, excludeSexuality: sexuality ? filters.excludeSexuality : false })
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="f-fandom">Fandom</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={filters.excludeFandom}
                  disabled={!filters.fandom.trim()}
                  onChange={(e) => set({ excludeFandom: e.target.checked })}
                />
                Exclude selected
              </label>
            </div>
            <Input
              id="f-fandom"
              list="fandom-options"
              className={selectClass}
              value={filters.fandom}
              placeholder="Type a fandom (e.g. K-pop, anime)"
              onChange={(e) =>
                set({ fandom: e.target.value, excludeFandom: e.target.value.trim() ? filters.excludeFandom : false })
              }
            />
            <datalist id="fandom-options">
              {fandomOptions.map(({ value, accountCount }) => (
                <option
                  key={value}
                  value={value}
                  label={`${accountCount} ${accountCount === 1 ? 'account' : 'accounts'}`}
                />
              ))}
            </datalist>
            <p className="text-xs text-muted-foreground">
              Fandom names can be written in different ways. If you don&apos;t find people, don&apos;t get discouraged—try common variations, short forms, or acronyms.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="f-language">Language spoken</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={filters.excludeLanguage}
                  disabled={!filters.language}
                  onChange={(e) => set({ excludeLanguage: e.target.checked })}
                />
                Exclude selected
              </label>
            </div>
            <select
              id="f-language"
              className={selectClass}
              value={filters.language}
              onChange={(e) =>
                set({ language: e.target.value, excludeLanguage: e.target.value ? filters.excludeLanguage : false })
              }
            >
              <option value="">Any</option>
              {languageOptions.map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="f-mbti">MBTI</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={filters.excludeMbti}
                  disabled={!filters.mbti}
                  onChange={(e) => set({ excludeMbti: e.target.checked })}
                />
                Exclude selected
              </label>
            </div>
            <select
              id="f-mbti"
              className={selectClass}
              value={filters.mbti}
              onChange={(e) => set({ mbti: e.target.value, excludeMbti: e.target.value ? filters.excludeMbti : false })}
            >
              <option value="">Any</option>
              {MBTI_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Age</legend>
            <div className="flex items-center gap-2">
              <Input
                aria-label="Minimum age"
                type="number"
                min={13}
                placeholder="min"
                value={filters.minAge ?? ''}
                onChange={(e) => set({ minAge: toAge(e.target.value) })}
                className="border-2"
              />
              <span aria-hidden>–</span>
              <Input
                aria-label="Maximum age"
                type="number"
                min={13}
                placeholder="max"
                value={filters.maxAge ?? ''}
                onChange={(e) => set({ maxAge: toAge(e.target.value) })}
                className="border-2"
              />
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={filters.pokedMe}
              onChange={(e) => set({ pokedMe: e.target.checked })}
            />
            Only people who poked me
          </label>
          <Button variant="ghost" size="sm" onClick={() => onFiltersChange(EMPTY_FILTERS)} disabled={active === 0}>
            <X data-icon="inline-start" />
            Clear filters
          </Button>
        </PopoverContent>
      </Popover>
      <Link
        href="/about"
        className="inline-flex h-9 shrink-0 items-center rounded-full border-2 border-border bg-card px-2.5 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-sm"
      >
        About Us
      </Link>
    </div>
  )
}
