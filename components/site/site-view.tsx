'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { mutate } from 'swr'
import { toast } from 'sonner'
import { useUI } from '@/components/app-providers'
import { Film, ImageIcon, Layers, Music, Palette, Plus, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TopBar } from '@/components/top-bar'
import { BlockCanvas } from '@/components/site/block-canvas'
import { OverlayLayer } from '@/components/site/overlay-layer'
import { OverlayPanel } from '@/components/site/overlay-panel'
import { PokeButton } from '@/components/site/poke-button'
import { ProfileEditor, ProfilePanel } from '@/components/site/profile-panel'
import { SiteComments } from '@/components/site/site-comments'
import { ThemePanel } from '@/components/site/theme-panel'
import { useMe, useSite } from '@/hooks/use-data'
import { sendJSON } from '@/lib/api'
import { fontCss, newId } from '@/lib/site-utils'
import type { Block, BlockType, EditableSite, Overlay, PokeSite } from '@/lib/types'

function toEditable(site: PokeSite): EditableSite {
  const { userId: _u, username: _n, updatedAt: _t, ...rest } = site
  return structuredClone(rest)
}

function makeBlock(type: BlockType): Block {
  const id = newId()
  switch (type) {
    case 'text':
      return { id, type, width: 6, content: 'Write anything here…', font: 'clean', size: 'md', align: 'left' }
    case 'sticker':
      return { id, type, width: 2, src: '', alt: '', rotate: 0 }
    case 'music':
      return { id, type, width: 4, source: 'youtube', ref: '', title: '', style: 'classic' }
    case 'playlist':
      return {
        id,
        type,
        width: 6,
        heading: 'My playlist',
        tracks: [],
        backgroundColor: '#fff0f6',
        textColor: '#52132f',
        borderColor: '#e45c91',
      }
    case 'shelf':
      return { id, type, width: 6, heading: 'Currently watching', items: [] }
  }
}

const ADD_OPTIONS: { type: BlockType; label: string; icon: React.ReactNode }[] = [
  { type: 'text', label: 'Text box', icon: <Type /> },
  { type: 'sticker', label: 'Sticker / image', icon: <ImageIcon /> },
  { type: 'music', label: 'Music player', icon: <Music /> },
  { type: 'playlist', label: 'Playlist', icon: <Music /> },
  { type: 'shelf', label: 'Movie / series shelf', icon: <Film /> },
]

export function SiteView({ username, initialEdit }: { username: string; initialEdit: boolean }) {
  const { guestDemo, saveGuestDemo } = useUI()
  const { me } = useMe()
  const { data, error, isLoading } = useSite(username)
  const [draft, setDraft] = useState<EditableSite | null>(null)
  const [saving, setSaving] = useState(false)
  const [autoOpened, setAutoOpened] = useState(false)
  const [overlayMode, setOverlayMode] = useState(false)
  const [selectedOverlay, setSelectedOverlay] = useState<string | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const isOwner = data?.site.userId === me?.id
  if (data && isOwner && initialEdit && !autoOpened) {
    setAutoOpened(true)
    setDraft(toEditable(data.site))
  }

  if (isLoading) return <Shell>{<p className="p-10 text-center">Loading…</p>}</Shell>
  if (error || !data)
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-10 text-center">
          <p className="font-display text-3xl">Poke Site not found</p>
          <p className="text-muted-foreground">It may not exist, or one of you has blocked the other.</p>
          <Button render={<Link href="/" />} className="border-2 border-border">
            Back to all sites
          </Button>
        </div>
      </Shell>
    )

  const editing = draft !== null
  const view: EditableSite = draft ?? data.site
  const { theme } = view
  const overlays: Overlay[] = view.overlays ?? []
  const overlayEditing = editing && overlayMode

  const setOverlays = (next: Overlay[]) => draft && setDraft({ ...draft, overlays: next })
  const changeOverlay = (next: Overlay) => setOverlays(overlays.map((o) => (o.id === next.id ? next : o)))
  const removeOverlay = (id: string) => {
    setOverlays(overlays.filter((o) => o.id !== id))
    setSelectedOverlay(null)
  }
  const stopEditing = () => {
    setDraft(null)
    setOverlayMode(false)
    setSelectedOverlay(null)
  }
  const dropPoint = () => {
    const stage = stageRef.current
    const rect = stage?.getBoundingClientRect()
    const freeEditTab = stage?.querySelector<HTMLElement>('[aria-label="Free edit tab"]')
    if (rect && freeEditTab && window.matchMedia('(max-width: 767px)').matches) {
      return { x: 50, y: Math.round(freeEditTab.getBoundingClientRect().top - rect.top + 140) }
    }
    const y = rect ? Math.max(40, Math.min(rect.height - 40, window.innerHeight / 2 - rect.top)) : 200
    return { x: 50, y: Math.round(y) }
  }
  const focusFreeEditTab = () => {
    if (!window.matchMedia('(max-width: 767px)').matches) return
    setTimeout(() => {
      stageRef.current?.querySelector<HTMLElement>('[aria-label="Free edit tab"]')?.scrollIntoView({ behavior: 'auto', block: 'start' })
    }, 0)
  }

  async function save() {
    if (!draft) return
    setSaving(true)
    try {
      if (guestDemo?.user.username === username) {
        saveGuestDemo(draft)
      } else {
        const { site } = await sendJSON<{ site: PokeSite }>('/api/sites', draft, 'PUT')
        await mutate(`/api/sites/${encodeURIComponent(username)}`, { ...data!, site }, { revalidate: false })
        mutate('/api/sites')
      }
      stopEditing()
      toast.success(guestDemo ? 'Saved in this browser. This demo site is not published.' : 'Saved! Your Poke Site is updated.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`site-view-shell min-h-dvh overflow-x-clip transition-colors ${overlayEditing ? 'site-overlay-editing' : ''}`} style={{ background: theme.background, color: theme.text, fontFamily: fontCss(theme.font) }}>
      <TopBar />
      {isOwner && (
        <div className="sticky top-[62px] z-40 border-b-2 border-border bg-card text-card-foreground">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 font-sans max-md:gap-1.5 max-md:px-3">
            {editing ? (
              <>
                <span className="mr-auto text-sm font-semibold max-md:basis-full max-md:text-xs">Editing — changes preview live</span>
                <div className="flex flex-wrap items-center gap-2 max-md:gap-1.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button size="sm" variant="outline" className="border-2">
                          <Plus data-icon="inline-start" />
                          Add block
                        </Button>
                      }
                    />
                    <DropdownMenuContent align="end">
                      <DropdownMenuGroup>
                        {ADD_OPTIONS.filter((option) => option.type !== 'playlist' || !view.blocks.some((block) => block.type === 'playlist')).map((o) => (
                          <DropdownMenuItem key={o.type} onClick={() => setDraft({ ...draft, blocks: [...draft.blocks, makeBlock(o.type)] })}>
                            {o.icon}
                            {o.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    size="sm"
                    variant={overlayMode ? 'default' : 'outline'}
                    className="border-2"
                    aria-pressed={overlayMode}
                    onClick={() => setOverlayMode((on) => !on)}
                  >
                    <Layers data-icon="inline-start" />
                    Overlays{overlays.length > 0 ? ` (${overlays.length})` : ''}
                  </Button>
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button size="sm" variant="outline" className="border-2">
                          <Palette data-icon="inline-start" />
                          Colors & font
                        </Button>
                      }
                    />
                    <PopoverContent align="end" className="w-72 border-2 border-border ink-shadow">
                      <ThemePanel theme={draft.theme} onChange={(t) => setDraft({ ...draft, theme: t })} />
                    </PopoverContent>
                  </Popover>
                  <Button size="sm" variant="ghost" onClick={stopEditing} disabled={saving}>
                    Cancel
                  </Button>
                  <Button size="sm" className="border-2 border-border" onClick={save} disabled={saving}>
                    {saving ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="mr-auto text-sm">This is your Poke Site.</span>
                <Button size="sm" className="border-2 border-border" onClick={() => setDraft(toEditable(data.site))}>
                  Edit my site
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      <div ref={stageRef} className="site-stage relative mx-auto max-w-6xl">
      <OverlayLayer layer="back" overlays={overlays} interactive={overlayEditing} selectedId={selectedOverlay} onSelect={setSelectedOverlay} onChange={changeOverlay} onRemove={removeOverlay} />
      <main className="relative grid gap-6 px-4 py-8 md:z-10 md:grid-cols-[340px_1fr]">
        <div className="site-profile-content">
          {editing ? (
            <ProfileEditor site={view} onChange={setDraft} />
          ) : (
            <ProfilePanel
              site={view}
              username={username}
              displayedBadges={data.displayedBadges}
              receivedPokeCount={data.receivedPokeCount}
              showPokePrompt={!isOwner}
            />
          )}
        </div>

        <section
          aria-label="Free edit tab"
          className="flex min-w-0 scroll-mt-36 flex-col gap-4 rounded-xl border-[3px] p-4"
          style={{ borderColor: theme.border, background: `${theme.card}66`, boxShadow: `5px 5px 0 0 ${theme.border}` }}
        >
          <BlockCanvas
            blocks={view.blocks}
            theme={theme}
            editing={editing}
            onChange={(blocks) => draft && setDraft({ ...draft, blocks })}
          />
          <div className="mt-auto flex justify-end pt-2">
            <PokeButton username={username} displayName={view.displayName} status={data.pokeStatus} threadId={data.threadId} theme={theme} />
          </div>
        </section>
      </main>
      <OverlayLayer layer="front" overlays={overlays} interactive={overlayEditing} selectedId={selectedOverlay} onSelect={setSelectedOverlay} onChange={changeOverlay} onRemove={removeOverlay} />
      </div>

      {!editing && (
        <div className="mx-auto max-w-6xl px-4 pb-8">
          <SiteComments
            username={username}
            commentsEnabled={view.commentsEnabled}
            isOwner={isOwner}
            isLocalDemo={guestDemo?.user.username === username}
            theme={theme}
          />
        </div>
      )}

      {overlayEditing && (
        <OverlayPanel
          overlays={overlays}
          selectedId={selectedOverlay}
          onSelect={setSelectedOverlay}
          onChange={setOverlays}
          onClose={() => setOverlayMode(false)}
          onAdd={focusFreeEditTab}
          stageHeight={stageRef.current?.scrollHeight ?? 1000}
          dropPoint={dropPoint}
        />
      )}
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh polka">
      <TopBar />
      {children}
    </div>
  )
}
