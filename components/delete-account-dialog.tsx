'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { revalidateAll, sendJSON } from '@/lib/api'

export function DeleteAccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function changeOpen(next: boolean) {
    if (!next) {
      setUsername('')
      setPassword('')
      setUnderstood(false)
      setError(null)
    }
    onOpenChange(next)
  }

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDeleting(true)
    setError(null)
    try {
      await sendJSON('/api/auth/delete-account', { username, password })
      changeOpen(false)
      await revalidateAll()
      router.replace('/')
      router.refresh()
      toast.success('Your account has been permanently deleted.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-2 border-border ink-shadow sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal text-destructive">Delete account permanently</DialogTitle>
          <DialogDescription>
            This permanently deletes your account and Poke Site, including your chats, comments, pokes, and uploaded files.
            Messages in chats with you will also be removed. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={deleteAccount}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-account-username">Username</Label>
            <Input
              id="delete-account-username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-account-password">Password</Label>
            <Input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <label className="flex items-start gap-2 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
              className="mt-1 accent-destructive"
            />
            <span>I understand that deleting my account is permanent.</span>
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={deleting} onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={deleting || !username.trim() || !password || !understood}>
              {deleting ? 'Deleting account…' : 'Delete account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
