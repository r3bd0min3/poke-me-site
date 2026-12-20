'use client'

import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SEXUALITY_FLAG_DESIGNS, SEXUALITY_OPTIONS, sexualityFlagKey, sexualityLabel } from '@/lib/site-utils'

export interface HeartFlagOption {
  value: string
  label: string
  flagKey: string | null
}

export const STANDARD_SEXUALITY_CHOICES: HeartFlagOption[] = SEXUALITY_OPTIONS.map((value) => ({
  value,
  label: sexualityLabel(value),
  flagKey: sexualityFlagKey(value),
}))

export const FLAG_DESIGN_CHOICES: HeartFlagOption[] = SEXUALITY_FLAG_DESIGNS.map(({ key, label }) => ({
  value: key,
  label,
  flagKey: key,
}))

export function PrideHeart({ flagKey, label, size = 20 }: { flagKey: string; label: string; size?: number }) {
  const clipId = `pride-heart-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const colors = SEXUALITY_FLAG_DESIGNS.find((flag) => flag.key === flagKey)?.colors
  if (!colors) return null
  const stripeHeight = 32 / colors.length

  return (
    <svg
      role="img"
      aria-label={`${label} flag`}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M16 28S3 20.5 3 11.5C3 7 6.2 4 10 4c2.5 0 4.5 1.4 6 3.5C17.5 5.4 19.5 4 22 4c3.8 0 7 3 7 7.5C29 20.5 16 28 16 28Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {colors.map((color, index) => (
          <rect key={`${color}-${index}`} x="0" y={index * stripeHeight} width="32" height={stripeHeight + 0.1} fill={color} />
        ))}
      </g>
      <path
        d="M16 28S3 20.5 3 11.5C3 7 6.2 4 10 4c2.5 0 4.5 1.4 6 3.5C17.5 5.4 19.5 4 22 4c3.8 0 7 3 7 7.5C29 20.5 16 28 16 28Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export function SexualityMarker({
  sexuality,
  flagKey,
  size = 20,
}: {
  sexuality: string
  flagKey: string | null
  size?: number
}) {
  if (sexuality === 'Questioning') {
    return (
      <span
        role="img"
        aria-label="Questioning"
        className="inline-flex shrink-0 items-center justify-center font-bold leading-none"
        style={{ width: size, height: size, fontSize: size * 0.8 }}
      >
        ?
      </span>
    )
  }
  return flagKey ? <PrideHeart flagKey={flagKey} label={sexuality} size={size} /> : null
}

export function HeartFlagPicker({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  emptyLabel,
}: {
  value: string
  options: HeartFlagOption[]
  onChange: (value: string) => void
  ariaLabel: string
  id?: string
  emptyLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)

  function choose(nextValue: string) {
    onChange(nextValue)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            id={id}
            aria-label={ariaLabel}
            className="h-9 w-full justify-between border-2 bg-card px-2"
          >
            <span className="flex min-w-0 items-center gap-2">
              {selected && <SexualityMarker sexuality={selected.value} flagKey={selected.flagKey} size={19} />}
              <span className="truncate">{selected?.label ?? emptyLabel ?? 'Choose a flag…'}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden />
          </Button>
        }
      />
      <PopoverContent align="start" className="max-h-64 w-72 overflow-y-auto border-2 border-border p-1">
        <div className="flex flex-col gap-0.5">
          {emptyLabel !== undefined && (
            <button
              type="button"
              aria-pressed={!value}
              className="rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
              onClick={() => choose('')}
            >
              {emptyLabel}
            </button>
          )}
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={option.value === value}
              className="flex items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
              onClick={() => choose(option.value)}
            >
              <SexualityMarker sexuality={option.value} flagKey={option.flagKey} size={20} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
