'use client'

import { Film, Plus, Search, X } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { newId } from '@/lib/site-utils'
import type { MovieResult, ShelfBlock, ShelfItem } from '@/lib/types'

export function ShelfBlockView({ block }: { block: ShelfBlock }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      {block.heading && <p className="text-lg font-bold">{block.heading}</p>}
      {block.items.length === 0 ? (
        <p className="text-sm opacity-70">The shelf is empty — edit to add movies or series.</p>
      ) : (
        <ul className="flex gap-3 overflow-x-auto pb-1">
          {block.items.map((item) => (
            <li key={item.id} className="flex w-24 shrink-0 flex-col gap-1">
              {item.poster ? (
                <img
                  src={item.poster || '/placeholder.svg'}
                  alt={`Poster for ${item.title}`}
                  className="aspect-[2/3] w-full rounded-md border-2 object-cover"
                  style={{ borderColor: 'currentColor' }}
                  loading="lazy"
                />
              ) : (
                <div className="flex aspect-[2/3] w-full items-center justify-center rounded-md border-2 border-dashed" style={{ borderColor: 'currentColor' }}>
                  <Film className="size-6 opacity-60" aria-hidden />
                </div>
              )}
              <p className="line-clamp-2 text-xs leading-tight font-semibold">{item.title}</p>
              {item.year && <p className="text-[11px] opacity-70">{item.year}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface SearchResponse {
  configured: boolean
  results: MovieResult[]
  error?: string | null
}

export function ShelfBlockEditor({ block, onChange }: { block: ShelfBlock; onChange: (b: ShelfBlock) => void }) {
  const [q, setQ] = useState('')
  const deferred = useDeferredValue(q.trim())
  const { data, isLoading } = useSWR<SearchResponse>(`/api/movies?q=${encodeURIComponent(deferred)}`, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  })
  const configured = data?.configured ?? true

  function add(item: Omit<ShelfItem, 'id'>) {
    if (block.items.length >= 12) return
    onChange({ ...block, items: [...block.items, { ...item, id: newId('m') }] })
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs font-medium">
        Shelf heading
        <Input value={block.heading} maxLength={60} onChange={(e) => onChange({ ...block, heading: e.target.value })} className="border-2" />
      </label>

      {block.items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {block.items.map((item) => (
            <li key={item.id} className="flex items-center gap-1 rounded-full border-2 border-border bg-card py-0.5 pr-1 pl-2.5 text-xs">
              {item.title}
              <button
                type="button"
                aria-label={`Remove ${item.title}`}
                className="rounded-full p-0.5 hover:bg-muted"
                onClick={() => onChange({ ...block, items: block.items.filter((i) => i.id !== item.id) })}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {configured ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="omdb-search" className="text-xs font-medium">
            Search movies & series (OMDb)
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 opacity-60" aria-hidden />
            <Input id="omdb-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Spirited Away" className="border-2 pl-8" />
          </div>
          {deferred.length >= 2 && (
            <ul className="flex max-h-56 flex-col overflow-y-auto rounded-md border-2 border-border" aria-busy={isLoading}>
              {data?.results.map((r) => (
                <li key={r.imdbID}>
                  <button
                    type="button"
                    onClick={() => add({ title: r.title, year: r.year, poster: r.poster, kind: r.kind })}
                    className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-muted"
                  >
                    <img src={r.poster || '/placeholder.svg'} alt="" className="h-12 w-8 shrink-0 rounded-sm border border-border object-cover" />
                    <span className="flex-1">
                      {r.title} <span className="text-muted-foreground">({r.year})</span>
                    </span>
                    <Plus className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
              {!isLoading && data && data.results.length === 0 && (
                <li className="px-2 py-2 text-sm text-muted-foreground">{data.error ?? 'No results'}</li>
              )}
            </ul>
          )}
        </div>
      ) : (
        <p className="rounded-md bg-secondary px-3 py-2 text-xs leading-relaxed">
          Live search turns on once an <code>OMDB_API_KEY</code> is added. For now, add titles by hand:
        </p>
      )}
      <ManualAdd onAdd={add} />
    </div>
  )
}

function ManualAdd({ onAdd }: { onAdd: (item: Omit<ShelfItem, 'id'>) => void }) {
  const [title, setTitle] = useState('')
  const [year, setYear] = useState('')
  const [poster, setPoster] = useState('')
  const posterOk = !poster || /^https:\/\//i.test(poster)

  return (
    <details className="rounded-md border-2 border-dashed border-border p-2 text-sm">
      <summary className="cursor-pointer text-xs font-medium">Add manually (title + poster URL)</summary>
      <div className="mt-2 flex flex-col gap-2">
        <Input aria-label="Title" placeholder="Title" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} className="border-2" />
        <Input aria-label="Year" placeholder="Year (optional)" value={year} maxLength={12} onChange={(e) => setYear(e.target.value)} className="border-2" />
        <Input aria-label="Poster URL" placeholder="https://…/poster.jpg" value={poster} onChange={(e) => setPoster(e.target.value)} className="border-2" />
        {!posterOk && <p className="text-xs text-destructive">Poster link must start with https://</p>}
        <Button
          type="button"
          size="sm"
          className="border-2 border-border"
          disabled={!title.trim() || !posterOk}
          onClick={() => {
            onAdd({ title: title.trim(), year: year.trim(), poster: poster.trim(), kind: 'movie' })
            setTitle('')
            setYear('')
            setPoster('')
          }}
        >
          Add to shelf
        </Button>
      </div>
    </details>
  )
}
