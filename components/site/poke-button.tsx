'use client'

import { useState } from 'react'
import { mutate } from 'swr'
import { toast } from 'sonner'
import { useUI } from '@/components/app-providers'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useMe } from '@/hooks/use-data'
import { ApiError, sendJSON } from '@/lib/api'
import { ADULT_WARNING_AGE, MIN_AGE, type AgeGap } from '@/lib/site-utils'
import type { PokeStatus, Theme } from '@/lib/types'

const LABEL: Record<Exclude<PokeStatus, 'self'>, string> = {
  none: 'poke me!',
  sent: 'poked! waiting…',
  received: 'poke back!',
  mutual: 'mutual! open chat',
}

export function AgeGapCopy({ gap, name }: { gap: AgeGap; name: string }) {
  if (gap === 'minor_to_older') {
    return (
      <>
        <DialogDescription>
          You&apos;re {MIN_AGE}, the youngest age allowed on Poke Me, and {name} is {ADULT_WARNING_AGE} or older.
        </DialogDescription>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Never share your address, school, phone number or photos you wouldn&apos;t want public.</li>
          <li>Nobody should ask you to keep secrets or move to another app.</li>
          <li>If anything feels off, stop and tell a trusted adult. You can block anyone from the chat.</li>
        </ul>
      </>
    )
  }
  return (
    <>
      <DialogDescription>
        {name} is {MIN_AGE}, the youngest age allowed on Poke Me, and you&apos;re {ADULT_WARNING_AGE} or older.
      </DialogDescription>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Please think twice before poking. If you go ahead, keep everything friendly and appropriate.</li>
        <li>Don&apos;t ask for personal details, photos or to move the chat elsewhere.</li>
        <li>If they seem uncomfortable, stop and block or leave the chat.</li>
      </ul>
    </>
  )
}

export function PokeButton({
  username,
  displayName,
  status,
  threadId,
  theme,
}: {
  username: string
  displayName: string
  status: PokeStatus
  threadId: string | null
  theme: Theme
}) {
  const { me, isLoading: isMeLoading } = useMe()
  const { openAuth, openChat } = useUI()
  const [pending, setPending] = useState(false)
  const [ageGap, setAgeGap] = useState<AgeGap | null>(null)
  const isSelf = me?.username.toLowerCase() === username.toLowerCase()
  const pokeStatus = status === 'self' && !isSelf && !isMeLoading ? 'none' : status
  if (pokeStatus === 'self') return null

  async function poke(confirmAgeGap: boolean) {
    setPending(true)
    try {
      const res = await sendJSON<{ status: PokeStatus; threadId: string | null }>('/api/pokes', {
        username,
        confirmAgeGap,
      })
      setAgeGap(null)
      await Promise.all([
        mutate(`/api/sites/${encodeURIComponent(username)}`),
        mutate('/api/sites'),
        mutate((key) => typeof key === 'string' && key.startsWith('/api/chats')),
      ])
      if (res.status === 'mutual') {
        toast.success(`It's mutual! Chat with ${displayName} is unlocked.`, {
          action: { label: 'Open chat', onClick: () => openChat(res.threadId) },
        })
      } else {
        toast(`You poked ${displayName}!`, { description: 'If they poke back, chat unlocks.' })
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'age_gap') {
        setAgeGap(err.data?.direction as AgeGap)
      } else {
        setAgeGap(null)
        toast.error(err instanceof Error ? err.message : 'Could not poke')
      }
    } finally {
      setPending(false)
    }
  }

  function onClick() {
    if (!me) return openAuth('login')
    if (pokeStatus === 'mutual') return openChat(threadId)
    if (pokeStatus === 'sent') return
    void poke(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={pending || pokeStatus === 'sent'}
        className="rounded-lg border-2 px-6 py-2 font-display text-xl transition-transform hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-default disabled:opacity-70"
        style={{
          background: pokeStatus === 'received' || pokeStatus === 'mutual' ? theme.border : theme.card,
          color: pokeStatus === 'received' || pokeStatus === 'mutual' ? theme.card : theme.text,
          borderColor: theme.border,
          boxShadow: `3px 3px 0 0 ${theme.border}`,
        }}
      >
        {pending && !ageGap ? 'poking…' : LABEL[pokeStatus]}
      </button>

      <Dialog open={ageGap !== null} onOpenChange={(open) => !open && setAgeGap(null)}>
        <DialogContent className="border-2 border-border ink-shadow sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">Before you poke…</DialogTitle>
          </DialogHeader>
          {ageGap && <AgeGapCopy gap={ageGap} name={displayName} />}
          <DialogFooter>
            <Button variant="outline" className="border-2" onClick={() => setAgeGap(null)} disabled={pending}>
              Cancel
            </Button>
            <Button className="border-2 border-border" onClick={() => poke(true)} disabled={pending}>
              {pending ? 'poking…' : 'Poke anyway'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
