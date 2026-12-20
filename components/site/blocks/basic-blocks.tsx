'use client'

import { Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { uploadFile } from '@/lib/api'
import { FONT_OPTIONS, fontCss } from '@/lib/site-utils'
import type { FontKey, StickerBlock, TextBlock } from '@/lib/types'

const SIZE_CLASS: Record<TextBlock['size'], string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
  xl: 'text-4xl',
}

export function TextBlockView({ block }: { block: TextBlock }) {
  return (
    <p
      className={`p-4 leading-relaxed whitespace-pre-wrap break-words ${SIZE_CLASS[block.size]}`}
      style={{ fontFamily: fontCss(block.font), textAlign: block.align }}
    >
      {block.content || <span className="opacity-50">Empty text box</span>}
    </p>
  )
}

const selectClass = 'h-9 rounded-md border-2 border-border bg-card px-2 text-sm'

export function TextBlockEditor({ block, onChange }: { block: TextBlock; onChange: (b: TextBlock) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs font-medium">
        Text
        <textarea
          value={block.content}
          maxLength={2000}
          rows={5}
          onChange={(e) => onChange({ ...block, content: e.target.value })}
          className="rounded-md border-2 border-border bg-card px-2 py-1.5 text-sm leading-relaxed"
        />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Font
          <select className={selectClass} value={block.font} onChange={(e) => onChange({ ...block, font: e.target.value as FontKey })}>
            {FONT_OPTIONS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Size
          <select className={selectClass} value={block.size} onChange={(e) => onChange({ ...block, size: e.target.value as TextBlock['size'] })}>
            <option value="sm">Small</option>
            <option value="md">Medium</option>
            <option value="lg">Large</option>
            <option value="xl">Huge</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Align
          <select className={selectClass} value={block.align} onChange={(e) => onChange({ ...block, align: e.target.value as TextBlock['align'] })}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
      </div>
    </div>
  )
}

export function StickerBlockView({ block }: { block: StickerBlock }) {
  if (!block.src) return <p className="p-4 text-sm opacity-70">No image yet</p>
  return (
    <div className="flex items-center justify-center p-3">
      <img
        src={block.src || '/placeholder.svg'}
        alt={block.alt}
        className="max-h-64 w-auto max-w-full object-contain drop-shadow-md"
        style={{ transform: `rotate(${block.rotate}deg)` }}
      />
    </div>
  )
}

export function StickerBlockEditor({ block, onChange }: { block: StickerBlock; onChange: (b: StickerBlock) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  async function onFile(file: File | undefined) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
      toast.error('Stickers can be PNG, JPG or GIF')
      return
    }
    setUploading(true)
    try {
      const src = await uploadFile(file, 'image')
      onChange({ ...block, src, alt: block.alt || file.name.replace(/\.\w+$/, '') })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" className="sr-only" tabIndex={-1} onChange={(e) => onFile(e.target.files?.[0])} />
      <Button type="button" variant="outline" className="border-2" disabled={uploading} onClick={() => fileRef.current?.click()}>
        <Upload data-icon="inline-start" />
        {uploading ? 'Uploading…' : 'Upload PNG / JPG / GIF (max 4MB)'}
      </Button>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Description (for screen readers & search)
        <Input value={block.alt} maxLength={120} onChange={(e) => onChange({ ...block, alt: e.target.value })} className="border-2" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Tilt: {block.rotate}°
        <input
          type="range"
          min={-30}
          max={30}
          value={block.rotate}
          onChange={(e) => onChange({ ...block, rotate: Number(e.target.value) })}
          className="accent-primary"
        />
      </label>
    </div>
  )
}
