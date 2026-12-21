'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Copy, FlipHorizontal, ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { uploadFile } from '@/lib/api'
import { MAX_IMAGE_MB, MAX_OVERLAYS, newId } from '@/lib/site-utils'
import type { Overlay } from '@/lib/types'

interface Props {
  overlays: Overlay[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onChange: (overlays: Overlay[]) => void
  onClose: () => void
  onAdd: (id: string) => void
  stageHeight: number
  /** Where a newly added image should appear (page-relative), so it lands on screen. */
  dropPoint: () => { x: number; y: number }
}

function Field({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs font-medium">
      <span className="flex justify-between">
        {label}
        {value && <span className="font-mono text-muted-foreground">{value}</span>}
      </span>
      {children}
    </label>
  )
}

export function OverlayPanel({ overlays, selectedId, onSelect, onChange, onClose, onAdd, stageHeight, dropPoint }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const selected = overlays.find((o) => o.id === selectedId) ?? null

  const update = (patch: Partial<Overlay>) =>
    selected && onChange(overlays.map((o) => (o.id === selected.id ? { ...o, ...patch } : o)))

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (overlays.length >= MAX_OVERLAYS) return toast.error(`You can have up to ${MAX_OVERLAYS} overlay images.`)
    setUploading(true)
    try {
      const src = await uploadFile(file, 'image')
      const { x, y } = dropPoint()
      const overlay: Overlay = {
        id: newId('o'),
        src,
        alt: file.name.replace(/\.[^.]+$/, '').slice(0, 80),
        x,
        y,
        width: 20,
        rotation: 0,
        opacity: 1,
        layer: 'front',
        flip: false,
      }
      onChange([...overlays, overlay])
      onSelect(overlay.id)
      onAdd(overlay.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not upload that image')
    } finally {
      setUploading(false)
    }
  }

  function duplicate() {
    if (!selected) return
    if (overlays.length >= MAX_OVERLAYS) return toast.error(`You can have up to ${MAX_OVERLAYS} overlay images.`)
    const copy = { ...selected, id: newId('o'), x: Math.min(120, selected.x + 4), y: selected.y + 24 }
    onChange([...overlays, copy])
    onSelect(copy.id)
  }

  function remove() {
    if (!selected) return
    onChange(overlays.filter((o) => o.id !== selected.id))
    onSelect(null)
  }

  return (
    <section
      aria-label="Overlay images"
      className="site-overlay-panel fixed right-3 bottom-3 left-3 z-40 grid max-h-[70dvh] gap-3 overflow-y-auto rounded-xl border-2 border-border bg-card p-3 font-sans text-card-foreground ink-shadow sm:left-auto sm:w-80"
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-card">
        <h2 className="mr-auto text-sm font-semibold">
          Overlay images <span className="font-normal text-muted-foreground">({overlays.length}/{MAX_OVERLAYS})</span>
        </h2>
        <Button size="sm" className="border-2 border-border" onClick={onClose}>
          Done
        </Button>
      </div>

      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" hidden onChange={onFile} />
      <Button
        type="button"
        variant="outline"
        className="border-2"
        disabled={uploading || overlays.length >= MAX_OVERLAYS}
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus data-icon="inline-start" />
        {uploading ? 'Uploading…' : (
          <>
            Add image <span className="hidden sm:inline">(PNG, JPG or GIF, max {MAX_IMAGE_MB}MB)</span>
            <span className="sm:hidden">(max {MAX_IMAGE_MB}MB)</span>
          </>
        )}
      </Button>

      {overlays.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Your overlay images">
          {overlays.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onSelect(o.id)}
                aria-pressed={o.id === selectedId}
                className={`size-12 overflow-hidden rounded-md border-2 bg-[repeating-conic-gradient(#0001_0_25%,transparent_0_50%)] bg-[length:10px_10px] ${o.id === selectedId ? 'border-blue-500' : 'border-border'}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.src} alt={o.alt || 'overlay'} className="size-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <div className="grid gap-3">
          <Field label="Horizontal position" value={`${Math.round(selected.x)}%`}>
            <input type="range" min={-20} max={120} step={1} value={selected.x} onChange={(e) => update({ x: Number(e.target.value) })} />
          </Field>
          <Field label="Vertical position" value={`${Math.round(selected.y)}px`}>
            <input type="range" min={0} max={Math.max(stageHeight, selected.y)} step={1} value={selected.y} onChange={(e) => update({ y: Number(e.target.value) })} />
          </Field>
          <Field label="Size" value={`${Math.round(selected.width)}%`}>
            <input type="range" min={3} max={100} step={1} value={selected.width} onChange={(e) => update({ width: Number(e.target.value) })} />
          </Field>
          <Field label="Rotation" value={`${Math.round(selected.rotation)}°`}>
            <input type="range" min={-180} max={180} step={1} value={selected.rotation} onChange={(e) => update({ rotation: Number(e.target.value) })} />
          </Field>
          <Field label="Opacity" value={`${Math.round(selected.opacity * 100)}%`}>
            <input type="range" min={10} max={100} step={5} value={Math.round(selected.opacity * 100)} onChange={(e) => update({ opacity: Number(e.target.value) / 100 })} />
          </Field>
          <div className="grid grid-cols-2 gap-1" role="group" aria-label="Layer">
            {(['front', 'back'] as const).map((layer) => (
              <Button
                key={layer}
                type="button"
                size="sm"
                variant={selected.layer === layer ? 'default' : 'outline'}
                className="border-2"
                aria-pressed={selected.layer === layer}
                onClick={() => update({ layer })}
              >
                {layer === 'front' ? 'In front of boxes' : 'Behind boxes'}
              </Button>
            ))}
          </div>
          <Field label="Description (for screen readers)">
            <Input value={selected.alt} maxLength={140} onChange={(e) => update({ alt: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" className="border-2" onClick={() => update({ flip: !selected.flip })}>
              <FlipHorizontal data-icon="inline-start" />
              Flip
            </Button>
            <Button type="button" size="sm" variant="outline" className="border-2" onClick={() => update({ rotation: 0 })}>
              Upright
            </Button>
            <Button type="button" size="sm" variant="outline" className="border-2" onClick={duplicate}>
              <Copy data-icon="inline-start" />
              Duplicate
            </Button>
            <Button type="button" size="sm" variant="outline" className="border-2 text-destructive" onClick={remove}>
              <Trash2 data-icon="inline-start" />
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Select an image to edit it. Drag it on the canvas or use the position controls to place it. The corner knob
          resizes and the top knob rotates.
        </p>
      )}
    </section>
  )
}
