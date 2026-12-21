'use client'

import { Link2, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { extractSpotifyTrackId, extractYouTubeId, newId } from '@/lib/site-utils'
import type { PlaylistBlock, PlaylistTrack } from '@/lib/types'

export function PlaylistBlockView({ block }: { block: PlaylistBlock }) {
  return (
    <section
      className="flex flex-col gap-3 rounded-lg border-2 p-3"
      style={{ background: block.backgroundColor, color: block.textColor, borderColor: block.borderColor }}
      aria-label={block.heading}
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-lg font-bold">{block.heading}</h2>
        <span className="shrink-0 text-xs opacity-70">{block.tracks.length}/6 tracks</span>
      </header>
      {block.tracks.length === 0 ? (
        <p className="text-sm opacity-70">Edit this playlist box to add tracks.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {block.tracks.map((track, index) => (
            <li key={track.id} className="overflow-hidden rounded-md border" style={{ borderColor: `${block.borderColor}80` }}>
              <p className="px-2 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider opacity-70">
                {track.source === 'spotify' ? 'Spotify' : 'YouTube'} · Track {index + 1}
              </p>
              <iframe
                className={`block w-full ${track.source === 'spotify' ? 'h-20' : 'h-[120px]'}`}
                src={
                  track.source === 'spotify'
                    ? `https://open.spotify.com/embed/track/${encodeURIComponent(track.ref)}?utm_source=generator`
                    : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(track.ref)}?controls=1&playsinline=1&rel=0`
                }
                title={`${track.source === 'spotify' ? 'Spotify' : 'YouTube'} playlist track ${index + 1}`}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function PlaylistBlockEditor({
  block,
  onChange,
}: {
  block: PlaylistBlock
  onChange: (block: PlaylistBlock) => void
}) {
  const [url, setUrl] = useState('')

  function addTrack() {
    if (block.tracks.length >= 6) {
      toast.error('A playlist can have at most 6 tracks.')
      return
    }

    const spotifyId = extractSpotifyTrackId(url)
    const youtubeId = extractYouTubeId(url)
    const track: PlaylistTrack | null = spotifyId
      ? { id: newId('pt'), source: 'spotify', ref: spotifyId }
      : youtubeId
        ? { id: newId('pt'), source: 'youtube', ref: youtubeId }
        : null
    if (!track) {
      toast.error('Paste a valid Spotify track or YouTube video link.')
      return
    }

    onChange({ ...block, tracks: [...block.tracks, track] })
    setUrl('')
  }

  function removeTrack(id: string) {
    onChange({ ...block, tracks: block.tracks.filter((track) => track.id !== id) })
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs font-medium">
        Board title
        <Input
          value={block.heading}
          maxLength={80}
          onChange={(event) => onChange({ ...block, heading: event.target.value })}
          className="border-2"
        />
      </label>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="mb-1 text-xs font-medium">Board colors</legend>
        {([
          ['backgroundColor', 'Background'],
          ['textColor', 'Text'],
          ['borderColor', 'Border'],
        ] as const).map(([field, label]) => (
          <label key={field} className="flex min-w-0 flex-col gap-1 text-[10px] font-medium">
            {label}
            <input
              type="color"
              value={block[field]}
              onChange={(event) => onChange({ ...block, [field]: event.target.value })}
              aria-label={`${label} color`}
              className="h-9 w-full cursor-pointer rounded-md border-2 border-border bg-card p-1"
            />
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Spotify or YouTube link
        <Input
          value={url}
          placeholder="Paste a track or video link"
          onChange={(event) => setUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              addTrack()
            }
          }}
          className="border-2"
        />
      </label>
      <Button type="button" variant="outline" className="border-2" onClick={addTrack} disabled={block.tracks.length >= 6}>
        <Plus data-icon="inline-start" />
        Add track ({block.tracks.length}/6)
      </Button>
      {block.tracks.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {block.tracks.map((track, index) => (
            <li key={track.id} className="flex items-center gap-2 rounded-md border border-border/50 px-2 py-1.5 text-xs">
              <Link2 className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                {track.source === 'spotify' ? 'Spotify' : 'YouTube'} · Track {index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeTrack(track.id)}
                aria-label={`Remove track ${index + 1}`}
                className="rounded p-1 text-destructive hover:bg-muted"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Playback is embedded in your Poke Site. Spotify availability and YouTube embedding depend on each track’s settings and region.
      </p>
    </div>
  )
}
