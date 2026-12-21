'use client'

import { useRef } from 'react'
import type { Overlay } from '@/lib/types'

const X_RANGE: [number, number] = [-20, 120]
const WIDTH_RANGE: [number, number] = [3, 100]

const clamp = (value: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, value))

interface Props {
  overlays: Overlay[]
  layer: 'front' | 'back'
  /** True while the overlay editor is open: images become draggable. */
  interactive: boolean
  selectedId?: string | null
  onSelect?: (id: string) => void
  onChange?: (next: Overlay) => void
  onRemove?: (id: string) => void
}

type Drag =
  | { kind: 'move'; startX: number; startY: number; overlay: Overlay; stage: DOMRect }
  | { kind: 'resize'; cx: number; cy: number; startDist: number; overlay: Overlay }
  | { kind: 'rotate'; cx: number; cy: number; overlay: Overlay }

/**
 * Free-floating images laid over (or behind) the page. Position is stored as a % of the
 * page width and pixels from the top, so it scales with the layout on any screen.
 */
export function OverlayLayer({ overlays, layer, interactive, selectedId, onSelect, onChange, onRemove }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const frame = useRef(0)
  const pending = useRef<Overlay | null>(null)

  const items = overlays.filter((o) => o.layer === layer)

  function schedule(next: Overlay) {
    pending.current = next
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      if (pending.current) onChange?.(pending.current)
      pending.current = null
    })
  }

  function flush() {
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = 0
    if (pending.current) onChange?.(pending.current)
    pending.current = null
    drag.current = null
  }

  function begin(event: React.PointerEvent, overlay: Overlay, kind: Drag['kind']) {
    event.stopPropagation()
    onSelect?.(overlay.id)
    const stage = stageRef.current?.getBoundingClientRect()
    const box = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-overlay]')?.getBoundingClientRect()
    if (!stage || !box) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    if (kind === 'move') drag.current = { kind, startX: event.clientX, startY: event.clientY, overlay, stage }
    if (kind === 'resize')
      drag.current = { kind, cx, cy, startDist: Math.hypot(event.clientX - cx, event.clientY - cy) || 1, overlay }
    if (kind === 'rotate') drag.current = { kind, cx, cy, overlay }
  }

  function move(event: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    if (d.kind === 'move') {
      const x = d.overlay.x + ((event.clientX - d.startX) / d.stage.width) * 100
      const y = d.overlay.y + (event.clientY - d.startY)
      schedule({ ...d.overlay, x: clamp(Math.round(x * 100) / 100, X_RANGE), y: clamp(Math.round(y), [0, Math.max(0, d.stage.height)]) })
    } else if (d.kind === 'resize') {
      const dist = Math.hypot(event.clientX - d.cx, event.clientY - d.cy)
      const width = clamp(Math.round(d.overlay.width * (dist / d.startDist) * 10) / 10, WIDTH_RANGE)
      schedule({ ...d.overlay, width })
    } else {
      let angle = (Math.atan2(event.clientY - d.cy, event.clientX - d.cx) * 180) / Math.PI + 90
      if (angle > 180) angle -= 360
      if (event.shiftKey) angle = Math.round(angle / 15) * 15
      else if (Math.abs(angle) < 3) angle = 0 // soft snap to upright
      schedule({ ...d.overlay, rotation: Math.round(angle * 10) / 10 })
    }
  }

  function onKeyDown(event: React.KeyboardEvent, overlay: Overlay) {
    const step = event.shiftKey ? 5 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-0.5 * step, 0],
      ArrowRight: [0.5 * step, 0],
      ArrowUp: [0, -4 * step],
      ArrowDown: [0, 4 * step],
    }
    if (event.key in moves) {
      event.preventDefault()
      const [dx, dy] = moves[event.key]
      onChange?.({ ...overlay, x: clamp(overlay.x + dx, X_RANGE), y: Math.max(0, overlay.y + dy) })
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onRemove?.(overlay.id)
    }
  }

  return (
    <div
      ref={stageRef}
      aria-hidden={!interactive}
      className={[
        'pointer-events-none absolute inset-0',
        layer === 'front' || interactive ? 'z-20' : 'z-0',
        layer === 'front' ? 'site-overlay-front' : '',
        layer === 'back' ? 'site-overlay-back' : '',
        interactive ? 'site-overlay-interactive' : '',
      ].join(' ')}
    >
      {items.map((o) => {
        const selected = interactive && o.id === selectedId
        return (
          <div
            key={o.id}
            data-overlay={o.id}
            tabIndex={interactive ? 0 : -1}
            role={interactive ? 'button' : undefined}
            aria-label={interactive ? `Overlay image: ${o.alt || 'untitled'}. Arrow keys move it, Delete removes it.` : undefined}
            className={`absolute select-none ${interactive ? 'cursor-move touch-none' : ''}`}
            style={{
              left: `${o.x}%`,
              top: o.y,
              width: `${o.width}%`,
              opacity: o.opacity,
              transform: `translate(-50%, -50%) rotate(${o.rotation}deg)`,
              pointerEvents: interactive ? 'auto' : 'none',
              outline: selected ? '2px dashed #3b82f6' : undefined,
              outlineOffset: 2,
            }}
            onPointerDown={interactive ? (e) => begin(e, o, 'move') : undefined}
            onPointerMove={interactive ? move : undefined}
            onPointerUp={interactive ? flush : undefined}
            onPointerCancel={interactive ? flush : undefined}
            onFocus={interactive ? () => onSelect?.(o.id) : undefined}
            onKeyDown={interactive ? (e) => onKeyDown(e, o) : undefined}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={o.src}
              alt={interactive ? '' : o.alt}
              draggable={false}
              loading="lazy"
              style={{ display: 'block', width: '100%', height: 'auto', transform: o.flip ? 'scaleX(-1)' : undefined }}
            />
            {selected && (
              <>
                <span
                  aria-hidden
                  title="Drag to rotate (hold Shift to snap)"
                  className="absolute -top-9 left-1/2 size-5 -translate-x-1/2 cursor-grab rounded-full border-2 border-blue-500 bg-white max-md:-top-11 max-md:size-8"
                  onPointerDown={(e) => begin(e, o, 'rotate')}
                  onPointerMove={move}
                  onPointerUp={flush}
                  onPointerCancel={flush}
                />
                <span
                  aria-hidden
                  className="absolute -top-4 left-1/2 h-4 w-px -translate-x-1/2 bg-blue-500 max-md:-top-5 max-md:h-5"
                />
                <span
                  aria-hidden
                  title="Drag to resize"
                  className="absolute -right-3 -bottom-3 size-5 cursor-nwse-resize rounded-sm border-2 border-blue-500 bg-white max-md:-right-4 max-md:-bottom-4 max-md:size-8"
                  onPointerDown={(e) => begin(e, o, 'resize')}
                  onPointerMove={move}
                  onPointerUp={flush}
                  onPointerCancel={flush}
                />
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
