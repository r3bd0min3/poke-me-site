'use client'

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { MusicBlockEditor, MusicBlockView } from '@/components/site/blocks/music-block'
import { PlaylistBlockEditor, PlaylistBlockView } from '@/components/site/blocks/playlist-block'
import { ShelfBlockEditor, ShelfBlockView } from '@/components/site/blocks/shelf-block'
import { StickerBlockEditor, StickerBlockView, TextBlockEditor, TextBlockView } from '@/components/site/blocks/basic-blocks'
import type { Block, BlockWidth, Theme } from '@/lib/types'

const SPAN: Record<BlockWidth, string> = {
  2: 'col-span-3 md:col-span-2',
  3: 'col-span-3',
  4: 'col-span-6 md:col-span-4',
  6: 'col-span-6',
}
const HEIGHTS = [{ value: 'auto', label: 'Auto' }, { value: 'short', label: 'Short' }, { value: 'tall', label: 'Tall' }] as const

const WIDTHS: { w: BlockWidth; label: string }[] = [
  { w: 2, label: 'S' },
  { w: 3, label: 'M' },
  { w: 4, label: 'L' },
  { w: 6, label: 'Full' },
]

const TYPE_LABEL: Record<Block['type'], string> = {
  text: 'Text',
  sticker: 'Sticker',
  music: 'Music',
  playlist: 'Playlist',
  shelf: 'Movie shelf',
}

interface Props {
  blocks: Block[]
  theme: Theme
  editing: boolean
  onChange?: (blocks: Block[]) => void
}

export function BlockCanvas({ blocks, theme, editing, onChange }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id || !onChange) return
    const from = blocks.findIndex((b) => b.id === active.id)
    const to = blocks.findIndex((b) => b.id === over.id)
    onChange(arrayMove(blocks, from, to))
  }

  const update = (next: Block) => onChange?.(blocks.map((b) => (b.id === next.id ? next : b)))
  const remove = (id: string) => onChange?.(blocks.filter((b) => b.id !== id))
  const move = (index: number, dir: -1 | 1) => {
    const to = index + dir
    if (to < 0 || to >= blocks.length) return
    onChange?.(arrayMove(blocks, index, to))
  }

  if (blocks.length === 0) {
    return (
      <p className="rounded-xl border-2 border-dashed p-10 text-center opacity-70" style={{ borderColor: theme.border }}>
        {editing ? 'Your canvas is empty — use “Add block” to drop in text, stickers, music, a playlist or a movie shelf.' : 'Nothing here yet.'}
      </p>
    )
  }

  const grid = (
    <ul className="grid grid-flow-row-dense grid-cols-6 gap-3">
      {blocks.map((block, index) => (
        <SortableBlock
          key={block.id}
          block={block}
          theme={theme}
          editing={editing}
          isFirst={index === 0}
          isLast={index === blocks.length - 1}
          onUpdate={update}
          onRemove={() => remove(block.id)}
          onMove={(dir) => move(index, dir)}
        />
      ))}
    </ul>
  )

  if (!editing) return grid
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={blocks.map((b) => b.id)} strategy={rectSortingStrategy}>
        {grid}
      </SortableContext>
    </DndContext>
  )
}

function SortableBlock({
  block,
  theme,
  editing,
  isFirst,
  isLast,
  onUpdate,
  onRemove,
  onMove,
}: {
  block: Block
  theme: Theme
  editing: boolean
  isFirst: boolean
  isLast: boolean
  onUpdate: (b: Block) => void
  onRemove: () => void
  onMove: (dir: -1 | 1) => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    disabled: !editing,
  })
  const transparent = block.type === 'sticker'

  return (
    <li
      ref={setNodeRef}
      className={`relative min-w-0 ${SPAN[block.width]} ${isDragging ? 'z-20 opacity-80' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div
        className={`h-full overflow-hidden rounded-xl ${transparent ? '' : 'border-2'} ${editing ? 'outline-2 outline-offset-2 outline-dashed' : ''}`}
        style={{
          background: transparent ? 'transparent' : theme.card,
          borderColor: theme.border,
          outlineColor: editing ? `${theme.border}55` : undefined,
          boxShadow: transparent ? undefined : `3px 3px 0 0 ${theme.border}`,
          minHeight: block.height === 'short' ? 110 : block.height === 'tall' ? 280 : undefined,
        }}
      >
        {editing && (
          <div className="flex items-center gap-1 border-b-2 border-border bg-secondary px-1.5 py-1 text-xs text-secondary-foreground">
            <button
              ref={setActivatorNodeRef}
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag ${TYPE_LABEL[block.type]} block`}
              className="cursor-grab touch-none rounded p-1 hover:bg-card active:cursor-grabbing"
            >
              <GripVertical className="size-4" />
            </button>
            <span className="font-semibold">{TYPE_LABEL[block.type]}</span>
            <div className="ml-auto flex items-center gap-0.5" role="group" aria-label="Block width">
              {WIDTHS.map(({ w, label }) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={block.width === w}
                  aria-label={`Width ${label}`}
                  onClick={() => onUpdate({ ...block, width: w })}
                  className="rounded px-1.5 py-0.5 font-mono text-[11px] hover:bg-card aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {label}
                </button>
              ))}
            </div>
            <select aria-label="Block height" value={block.height ?? 'auto'} onChange={(e) => onUpdate({ ...block, height: e.target.value as NonNullable<Block['height']> })} className="max-w-16 rounded border border-border bg-card px-1 py-0.5 text-[10px]">
              {HEIGHTS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </select>
            <button type="button" aria-label="Move earlier" disabled={isFirst} onClick={() => onMove(-1)} className="rounded p-1 hover:bg-card disabled:opacity-30">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" aria-label="Move later" disabled={isLast} onClick={() => onMove(1)} className="rounded p-1 hover:bg-card disabled:opacity-30">
              <ArrowDown className="size-3.5" />
            </button>
            <Popover>
              <PopoverTrigger
                render={
                  <Button variant="ghost" size="icon-xs" aria-label={`Edit ${TYPE_LABEL[block.type]}`}>
                    <Pencil />
                  </Button>
                }
              />
              <PopoverContent className="w-80 border-2 border-border ink-shadow" align="end">
                <BlockEditor block={block} onChange={onUpdate} />
              </PopoverContent>
            </Popover>
            <Button variant="ghost" size="icon-xs" aria-label="Delete block" onClick={onRemove} className="text-destructive">
              <Trash2 />
            </Button>
          </div>
        )}
        <BlockView block={block} />
      </div>
    </li>
  )
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'text':
      return <TextBlockView block={block} />
    case 'sticker':
      return <StickerBlockView block={block} />
    case 'music':
      return <MusicBlockView block={block} />
    case 'playlist':
      return <PlaylistBlockView block={block} />
    case 'shelf':
      return <ShelfBlockView block={block} />
  }
}

function BlockEditor({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  switch (block.type) {
    case 'text':
      return <TextBlockEditor block={block} onChange={onChange} />
    case 'sticker':
      return <StickerBlockEditor block={block} onChange={onChange} />
    case 'music':
      return <MusicBlockEditor block={block} onChange={onChange} />
    case 'playlist':
      return <PlaylistBlockEditor block={block} onChange={onChange} />
    case 'shelf':
      return <ShelfBlockEditor block={block} onChange={onChange} />
  }
}
