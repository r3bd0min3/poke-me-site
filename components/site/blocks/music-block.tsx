'use client'

import { Pause, Play, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { uploadFile } from '@/lib/api'
import { extractSpotifyTrackId, extractYouTubeId } from '@/lib/site-utils'
import type { MusicBlock } from '@/lib/types'

function fmt(sec: number) {
  if (!Number.isFinite(sec)) return '0:00'
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
}

function youtubeEmbedUrl(videoId: string) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?controls=1&playsinline=1&autoplay=0&modestbranding=1&rel=0`
}

export function MusicBlockView({ block }: { block: MusicBlock }) {
  if (!block.ref) return <p className="p-4 text-sm opacity-70">No song yet — edit this block to add one.</p>
  if (block.source === 'youtube') return <YouTubeMini block={block} />
  if (block.source === 'spotify') return <SpotifyMini block={block} />
  return <RetroPlayer block={block} />
}

function YouTubeMini({ block }: { block: MusicBlock }) {
  const shell = block.style === 'vinyl' ? 'rounded-full border-4 p-3' : block.style === 'cassette' ? 'rounded-md border-4 p-2' : block.style === 'neon' ? 'rounded-xl border-2 shadow-[0_0_18px_currentColor] p-3' : 'rounded-xl border-2 p-3'
  return (
    <div className={`flex items-center gap-3 ${shell}`} style={{ borderColor: 'currentColor', background: block.style === 'minimal' ? 'transparent' : undefined }}>
      <iframe className={`aspect-video w-36 shrink-0 ${block.style === 'vinyl' ? 'rounded-full' : 'rounded-md'}`} style={{ border: '1px solid currentColor' }} src={youtubeEmbedUrl(block.ref)} title={block.title || 'YouTube player'} allow="autoplay; encrypted-media; picture-in-picture" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold tracking-[.2em] uppercase opacity-60">{block.style === 'cassette' ? 'SIDE A • PLAYING' : block.style === 'vinyl' ? '♫ vinyl selection' : block.style === 'neon' ? 'NOW TRANSMITTING' : 'Now playing'}</p>
        <p className="line-clamp-2 leading-snug font-semibold">{block.title || 'YouTube track'}</p>
      </div>
    </div>
  )
}

function SpotifyMini({ block }: { block: MusicBlock }) {
  return (
    <div className="overflow-hidden rounded-xl border-2 border-border">
      <iframe
        className="block h-[152px] w-full"
        src={`https://open.spotify.com/embed/track/${encodeURIComponent(block.ref)}?utm_source=generator`}
        title={`${block.title || 'Spotify track'} player`}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
    </div>
  )
}

function RetroPlayer({ block }: { block: MusicBlock }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  return (
    <div className={`flex flex-col gap-2 p-3 ${block.style === 'minimal' ? 'font-sans' : 'font-mono'} ${block.style === 'cassette' ? 'rounded-md border-4 border-double' : block.style === 'vinyl' ? 'rounded-2xl border-2' : block.style === 'neon' ? 'rounded-xl border-2 shadow-[0_0_18px_currentColor]' : 'rounded-lg border-2'}`} style={{ borderColor: 'currentColor' }}>
      <audio
        ref={audio}
        src={block.ref}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <div className="flex items-center gap-3">
        {block.style === 'vinyl' && <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-4 text-lg">◉</span>}
        {block.style === 'cassette' && <span className="flex size-10 shrink-0 items-center justify-center rounded border-2 text-lg">▤</span>}
        <button
          type="button"
          onClick={() => (playing ? audio.current?.pause() : audio.current?.play())}
          aria-label={playing ? 'Pause' : 'Play'}
          className="flex size-10 shrink-0 items-center justify-center rounded-sm border-2 shadow-[2px_2px_0_0_currentColor] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          style={{ borderColor: 'currentColor' }}
        >
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {playing ? '♪ ' : ''}
            {block.title || 'untitled.mp3'}
          </p>
          <p className="text-xs opacity-70">
            {fmt(time)} / {fmt(duration)}
          </p>
        </div>
      </div>
      <input
        type="range"
        aria-label="Seek"
        min={0}
        max={duration || 0}
        step={0.1}
        value={time}
        onChange={(e) => {
          if (audio.current) audio.current.currentTime = Number(e.target.value)
        }}
        className="h-3 w-full cursor-pointer appearance-none rounded-none border-2 bg-transparent [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-current"
        style={{
          borderColor: 'currentColor',
          background: `linear-gradient(to right, currentColor ${duration ? (time / duration) * 100 : 0}%, transparent 0)`,
        }}
      />
    </div>
  )
}

export function MusicBlockEditor({ block, onChange }: { block: MusicBlock; onChange: (b: MusicBlock) => void }) {
  const [url, setUrl] = useState(block.source === 'youtube' && block.ref ? `https://youtu.be/${block.ref}` : '')
  const [spotifyUrl, setSpotifyUrl] = useState(block.source === 'spotify' && block.ref ? `https://open.spotify.com/track/${block.ref}` : '')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const youtubePreviewId = block.source === 'youtube' ? extractYouTubeId(url) : null
  const spotifyPreviewId = block.source === 'spotify' ? extractSpotifyTrackId(spotifyUrl) : null

  async function onFile(file: File | undefined) {
    if (!file) return
    if (file.type !== 'audio/mpeg' && !file.name.toLowerCase().endsWith('.mp3')) {
      toast.error('Please choose an .mp3 file')
      return
    }
    setUploading(true)
    try {
      const ref = await uploadFile(file, 'audio')
      setUrl('')
      setSpotifyUrl('')
      onChange({ ...block, source: 'mp3', ref, title: block.title || file.name.replace(/\.mp3$/i, '') })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs font-medium">Player appearance
        <select value={block.style ?? 'classic'} onChange={(e) => onChange({ ...block, style: e.target.value as MusicBlock['style'] })} className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm">
          <option value="classic">Classic retro</option><option value="vinyl">Vinyl record</option><option value="cassette">Cassette tape</option><option value="minimal">Minimal</option><option value="neon">Neon player</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Song title
        <Input value={block.title} maxLength={120} onChange={(e) => onChange({ ...block, title: e.target.value })} className="border-2" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Paste a YouTube link
        <Input
          value={url}
          placeholder="https://youtube.com/watch?v=…"
          onChange={(e) => {
            setUrl(e.target.value)
            const id = extractYouTubeId(e.target.value)
            if (id) {
              setSpotifyUrl('')
              onChange({ ...block, source: 'youtube', ref: id })
            }
          }}
          className="border-2"
        />
        {url && !extractYouTubeId(url) && <span className="text-destructive">{"That doesn't look like a YouTube link"}</span>}
      </label>
      {youtubePreviewId && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium">YouTube preview</p>
          <iframe
            className="aspect-video w-full rounded-md border-2 border-border"
            src={youtubeEmbedUrl(youtubePreviewId)}
            title={`${block.title || 'YouTube track'} preview`}
            allow="autoplay; encrypted-media; picture-in-picture"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
      <label className="flex flex-col gap-1 text-xs font-medium">
        Or paste a Spotify track link
        <Input
          value={spotifyUrl}
          placeholder="https://open.spotify.com/track/…"
          onChange={(event) => {
            setSpotifyUrl(event.target.value)
            const id = extractSpotifyTrackId(event.target.value)
            if (id) {
              setUrl('')
              onChange({ ...block, source: 'spotify', ref: id })
            }
          }}
          className="border-2"
        />
        {spotifyUrl && !extractSpotifyTrackId(spotifyUrl) && (
          <span className="text-destructive">That doesn&apos;t look like a Spotify track link</span>
        )}
      </label>
      {spotifyPreviewId && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium">Spotify preview</p>
          <iframe
            className="h-[152px] w-full rounded-lg border-0"
            src={`https://open.spotify.com/embed/track/${encodeURIComponent(spotifyPreviewId)}?utm_source=generator`}
            title={`${block.title || 'Spotify track'} preview`}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        </div>
      )}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border/30" />
        or
        <span className="h-px flex-1 bg-border/30" />
      </div>
      <input ref={fileRef} type="file" accept=".mp3,audio/mpeg" className="sr-only" tabIndex={-1} onChange={(e) => onFile(e.target.files?.[0])} />
      <Button type="button" variant="outline" className="border-2" disabled={uploading} onClick={() => fileRef.current?.click()}>
        <Upload data-icon="inline-start" />
        {uploading ? 'Uploading…' : block.source === 'mp3' && block.ref ? 'Replace MP3' : 'Upload an MP3 (max 4MB)'}
      </Button>
    </div>
  )
}
