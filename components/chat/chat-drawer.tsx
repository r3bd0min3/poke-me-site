'use client'

import { ArrowLeft, Ban, ShieldAlert } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useChats, useMe, useMessages } from '@/hooks/use-data'
import { revalidateAll, sendJSON } from '@/lib/api'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeThread: string | null
  onActiveThreadChange: (id: string | null) => void
}

export function ChatDrawer({ open, onOpenChange, activeThread, onActiveThreadChange }: Props) {
  const { me } = useMe()
  const { chats } = useChats(Boolean(me))
  const active = chats.find((c) => c.id === activeThread) ?? null

  // Thread disappeared (blocked or account switched): fall back to the list.
  useEffect(() => {
    if (activeThread && me && chats.length >= 0 && !chats.some((c) => c.id === activeThread)) {
      const t = setTimeout(() => onActiveThreadChange(null), 600)
      return () => clearTimeout(t)
    }
  }, [activeThread, chats, me, onActiveThreadChange])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 border-l-2 border-border p-0 sm:max-w-md">
        <SheetHeader className="border-b-2 border-border">
          <SheetTitle className="flex items-center gap-2 font-display text-xl font-normal">
            {active && (
              <Button variant="ghost" size="icon-sm" onClick={() => onActiveThreadChange(null)} aria-label="Back to chats">
                <ArrowLeft />
              </Button>
            )}
            {active ? active.other.displayName : 'Chats'}
          </SheetTitle>
          <SheetDescription className="flex items-center gap-1.5 text-xs">
            <ShieldAlert className="size-3.5" aria-hidden />
            Text only · not moderated · block anytime
          </SheetDescription>
        </SheetHeader>
        {!me ? (
          <p className="p-6 text-sm text-muted-foreground">Log in to see your chats.</p>
        ) : active ? (
          <ChatThread
            threadId={active.id}
            meId={me.id}
            otherId={active.other.id}
            otherName={active.other.displayName}
            onBlocked={() => onActiveThreadChange(null)}
          />
        ) : chats.length === 0 ? (
          <p className="p-6 text-sm leading-relaxed text-muted-foreground">
            No chats yet. Chat unlocks when you and someone poke each other.
          </p>
        ) : (
          <ul className="flex-1 overflow-y-auto">
            {chats.map((chat) => (
              <li key={chat.id}>
                <button
                  type="button"
                  onClick={() => onActiveThreadChange(chat.id)}
                  className="flex w-full items-center gap-3 border-b border-border/20 px-4 py-3 text-left hover:bg-muted"
                >
                  <img src={chat.other.avatar || '/placeholder.svg'} alt="" className="size-10 rounded-full border-2 border-border object-cover" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{chat.other.displayName}</span>
                    <span className="truncate text-sm text-muted-foreground">{chat.lastMessage ?? 'Say hi!'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  )
}

function ChatThread({
  threadId,
  meId,
  otherId,
  otherName,
  onBlocked,
}: {
  threadId: string
  meId: string
  otherId: string
  otherName: string
  onBlocked: () => void
}) {
  const router = useRouter()
  const { data, mutate } = useMessages(threadId)
  const [text, setText] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const messages = data?.messages ?? []

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  async function send() {
    const value = text.trim()
    if (!value) return
    setText('')
    setNotice(null)
    try {
      await sendJSON(`/api/chats/${threadId}`, { text: value })
      mutate()
    } catch (err) {
      setText(value)
      setNotice(err instanceof Error ? err.message : 'Could not send')
    }
  }

  function rejectFiles(event: React.ClipboardEvent | React.DragEvent) {
    const files = 'clipboardData' in event ? event.clipboardData.files : event.dataTransfer.files
    if (files.length > 0) {
      event.preventDefault()
      setNotice('Chat is text-only — files and images are not allowed.')
    }
  }

  async function block() {
    try {
      await sendJSON('/api/blocks', { userId: otherId })
      onBlocked()
      await revalidateAll()
      toast.success(`${otherName} is blocked. You won't see each other anymore.`)
      router.push('/')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not block')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-end gap-2 border-b border-border/20 px-4 py-2">
        {confirmBlock ? (
          <>
            <span className="text-sm">Block {otherName}?</span>
            <Button size="sm" variant="ghost" onClick={() => setConfirmBlock(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={block}>
              Yes, block
            </Button>
          </>
        ) : (
          <Button size="sm" variant="destructive" onClick={() => setConfirmBlock(true)}>
            <Ban data-icon="inline-start" />
            Block
          </Button>
        )}
      </div>
      <ol className="flex flex-1 flex-col gap-2 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 && (
          <li className="m-auto text-center text-sm text-muted-foreground">{"It's mutual! Say hi to "}{otherName}.</li>
        )}
        {messages.map((m) => {
          const mine = m.senderId === meId
          return (
            <li
              key={m.id}
              className={`max-w-[80%] rounded-2xl border-2 border-border px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                mine ? 'self-end rounded-br-sm bg-primary text-primary-foreground' : 'self-start rounded-bl-sm bg-card'
              }`}
            >
              {m.text}
            </li>
          )
        })}
        <div ref={endRef} />
      </ol>
      <form
        className="flex flex-col gap-2 border-t-2 border-border p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        {notice && (
          <p role="alert" className="text-xs text-destructive">
            {notice}
          </p>
        )}
        <div className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            rows={1}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={rejectFiles}
            onDrop={rejectFiles}
            onDragOver={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="Type a message (text only)"
            className="min-h-10 flex-1 resize-none rounded-lg border-2 border-border bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="submit" className="h-auto border-2 border-border" disabled={!text.trim()}>
            Send
          </Button>
        </div>
      </form>
    </div>
  )
}
