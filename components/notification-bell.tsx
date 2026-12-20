'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useUI } from '@/components/app-providers'
import { useMe, useNotifications } from '@/hooks/use-data'
import { sendJSON } from '@/lib/api'

function timeAgo(ts: number) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

export function NotificationBell() {
  const { me } = useMe()
  const { openChat, playSound } = useUI()
  const { notifications, loaded, mutate } = useNotifications(me?.id ?? null)
  const unread = notifications.filter((n) => !n.read).length
  const seen = useRef<Set<string> | null>(null)
  const seenFor = useRef<string | null>(null)

  // Pop a toast for anything that arrives while you're looking at the page.
  useEffect(() => {
    if (!me) return
    if (!loaded) {
      seen.current = null
      return
    }
    if (seenFor.current !== me.id) {
      seenFor.current = me.id
      seen.current = null
    }
    if (seen.current === null) {
      seen.current = new Set(notifications.map((n) => n.id))
      return
    }
    const newNotifications = notifications.filter((notification) => !seen.current?.has(notification.id))
    if (newNotifications.length > 0) {
      playSound(newNotifications.some((notification) => notification.type === 'mutual') ? 'mutual' : 'poke')
    }
    for (const n of newNotifications) {
      seen.current.add(n.id)
      if (n.type === 'poke') toast(`${n.fromDisplayName} poked you!`, { description: 'Poke back to unlock chat.' })
      else
        toast.success(`It's mutual with ${n.fromDisplayName}!`, {
          action: n.threadId ? { label: 'Open chat', onClick: () => openChat(n.threadId) } : undefined,
        })
    }
  }, [notifications, loaded, me, openChat, playSound])

  async function markRead(open: boolean) {
    if (open && unread > 0) {
      await sendJSON('/api/notifications')
      mutate()
    }
  }

  return (
    <Popover onOpenChange={markRead}>
      <PopoverTrigger
        render={
          <Button variant="outline" size="icon" className="relative border-2" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <Bell />
            {unread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-border bg-primary text-[11px] font-bold text-primary-foreground">
                {unread}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 border-2 border-border p-0 ink-shadow">
        <p className="border-b-2 border-border px-4 py-2 font-display text-lg">Pokes</p>
        {notifications.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No pokes yet. Go poke someone!</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id} className="flex items-center gap-3 border-b border-border/20 px-4 py-3 last:border-0">
                <span className={`size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-primary'}`} aria-hidden />
                <div className="flex-1 text-sm leading-relaxed">
                  <Link href={`/u/${n.fromUsername}`} className="font-semibold underline-offset-4 hover:underline">
                    {n.fromDisplayName}
                  </Link>{' '}
                  {n.type === 'poke' ? 'poked you' : 'poked you back — chat unlocked!'}
                  <span className="block text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                </div>
                {n.type === 'poke' ? (
                  <Button size="xs" variant="outline" className="border-2" render={<Link href={`/u/${n.fromUsername}`} />}>
                    View
                  </Button>
                ) : (
                  n.threadId && (
                    <Button size="xs" className="border-2 border-border" onClick={() => openChat(n.threadId)}>
                      Chat
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
