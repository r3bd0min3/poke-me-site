'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { Ban } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { revalidateAll, sendJSON } from '@/lib/api'
import type { BlockedUser } from '@/lib/types'

export function BlockedUsersDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, error, isLoading } = useSWR<{ users: BlockedUser[] }>(open ? '/api/blocks' : null)
  const users = data?.users ?? []
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function unblock(user: BlockedUser) {
    setPendingId(user.id)
    try {
      await sendJSON('/api/blocks', { userId: user.id }, 'DELETE')
      await revalidateAll()
      toast.success(`${user.displayName} is unblocked.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not unblock this user.')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto border-2 border-border ink-shadow sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">Blocked users</DialogTitle>
          <DialogDescription>
            Unblocking someone lets their Poke Site appear again and allows them to interact with you.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <p className="py-4 text-sm text-muted-foreground">Loading blocked users…</p>
        ) : error ? (
          <p role="alert" className="py-4 text-sm text-destructive">
            Could not load your blocked users: {error.message}
          </p>
        ) : users.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {users.map((user) => (
              <li key={user.id} className="flex items-center gap-3 rounded-lg border-2 border-border bg-card p-2">
                <img src={user.avatar || '/placeholder.svg'} alt="" className="size-10 rounded-full border border-border object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{user.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-2"
                  disabled={pendingId !== null}
                  onClick={() => unblock(user)}
                >
                  {pendingId === user.id ? 'Unblocking…' : 'Unblock'}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
            <Ban className="size-6" aria-hidden />
            <p>You haven&apos;t blocked anyone.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
