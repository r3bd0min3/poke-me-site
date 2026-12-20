'use client'

import { useState } from 'react'
import { ColorWheel } from '@/components/site/color-wheel'
import { FONT_OPTIONS } from '@/lib/site-utils'
import type { FontKey, Theme } from '@/lib/types'

type ColorKey = Exclude<keyof Theme, 'font'>

const TARGETS: { key: ColorKey; label: string }[] = [
  { key: 'background', label: 'Background' },
  { key: 'card', label: 'Card fill' },
  { key: 'border', label: 'Border' },
  { key: 'text', label: 'Text' },
]

export function ThemePanel({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  const [target, setTarget] = useState<ColorKey>('background')
  const current = TARGETS.find((t) => t.key === target)!

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Color to edit" className="grid grid-cols-2 gap-1.5">
        {TARGETS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="radio"
            aria-checked={target === t.key}
            onClick={() => setTarget(t.key)}
            className={`flex items-center gap-2 rounded-md border-2 px-2 py-1.5 text-left text-xs font-semibold ${
              target === t.key ? 'border-border bg-secondary' : 'border-transparent hover:bg-muted'
            }`}
          >
            <span className="size-4 shrink-0 rounded-sm border border-border" style={{ background: theme[t.key] }} aria-hidden />
            {t.label}
          </button>
        ))}
      </div>
      <ColorWheel label={current.label} value={theme[target]} onChange={(hex) => onChange({ ...theme, [target]: hex })} />
      <label className="flex flex-col gap-1.5 text-xs font-medium">
        Site font
        <select
          value={theme.font}
          onChange={(e) => onChange({ ...theme, font: e.target.value as FontKey })}
          className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm"
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
