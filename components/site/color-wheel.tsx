'use client'

import { useEffect, useRef, useState } from 'react'
import { hexToHsv, hsvToHex, type HSV } from '@/lib/color'
import { isHexColor } from '@/lib/site-utils'

/** Hue/saturation wheel plus brightness slider. Emits on every pointer move. */
export function ColorWheel({ value, onChange, label }: { value: string; onChange: (hex: string) => void; label: string }) {
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(value))
  const [text, setText] = useState(value)
  const wheelRef = useRef<HTMLDivElement>(null)
  const lastEmitted = useRef(value)

  // Sync when the target changes from outside (e.g. switching background → text).
  useEffect(() => {
    if (value !== lastEmitted.current) {
      setHsv(hexToHsv(value))
      lastEmitted.current = value
    }
    setText(value)
  }, [value])

  function emit(next: HSV) {
    setHsv(next)
    const hex = hsvToHex(next)
    lastEmitted.current = hex
    setText(hex)
    onChange(hex)
  }

  function pickFromPointer(event: React.PointerEvent) {
    const rect = wheelRef.current!.getBoundingClientRect()
    const r = rect.width / 2
    const dx = event.clientX - rect.left - r
    const dy = event.clientY - rect.top - r
    const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
    const s = Math.min(1, Math.hypot(dx, dy) / r)
    emit({ h, s, v: hsv.v === 0 ? 1 : hsv.v })
  }

  function onKey(event: React.KeyboardEvent) {
    const step = event.shiftKey ? 10 : 2
    const map: Record<string, Partial<HSV>> = {
      ArrowLeft: { h: (hsv.h - step + 360) % 360 },
      ArrowRight: { h: (hsv.h + step) % 360 },
      ArrowUp: { s: Math.min(1, hsv.s + step / 100) },
      ArrowDown: { s: Math.max(0, hsv.s - step / 100) },
    }
    if (map[event.key]) {
      event.preventDefault()
      emit({ ...hsv, ...map[event.key] })
    }
  }

  const angle = (hsv.h * Math.PI) / 180
  const knobX = 50 + Math.sin(angle) * hsv.s * 50
  const knobY = 50 - Math.cos(angle) * hsv.s * 50

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={wheelRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} hue and saturation`}
        aria-valuetext={hsvToHex(hsv)}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuemin={0}
        aria-valuemax={360}
        className="relative mx-auto aspect-square w-48 touch-none rounded-full border-2 border-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          background:
            'radial-gradient(circle closest-side, #fff, transparent), conic-gradient(red, yellow, lime, cyan, blue, magenta, red)',
          filter: `brightness(${0.25 + hsv.v * 0.75})`,
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pickFromPointer(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pickFromPointer(e)
        }}
        onKeyDown={onKey}
      >
        <span
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-[0_0_0_2px_var(--foreground)]"
          style={{ left: `${knobX}%`, top: `${knobY}%`, background: hsvToHex(hsv) }}
          aria-hidden
        />
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Brightness
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(hsv.v * 100)}
          onChange={(e) => emit({ ...hsv, v: Number(e.target.value) / 100 })}
          className="w-full accent-primary"
          style={{ accentColor: hsvToHex({ ...hsv, v: 1 }) }}
        />
      </label>
      <div className="flex items-center gap-2">
        <span className="size-8 shrink-0 rounded-md border-2 border-border" style={{ background: value }} aria-hidden />
        <label className="sr-only" htmlFor={`hex-${label}`}>
          {label} hex code
        </label>
        <input
          id={`hex-${label}`}
          value={text}
          maxLength={7}
          onChange={(e) => {
            setText(e.target.value)
            const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
            if (isHexColor(v)) {
              lastEmitted.current = v.toLowerCase()
              setHsv(hexToHsv(v))
              onChange(v.toLowerCase())
            }
          }}
          className="h-8 w-full rounded-md border-2 border-border bg-card px-2 font-mono text-sm uppercase"
        />
      </div>
    </div>
  )
}
