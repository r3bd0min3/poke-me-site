'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, Copy, Download } from 'lucide-react'
import { revalidateAll, sendJSON } from '@/lib/api'
import type { PublicUser } from '@/lib/types'

type Mode = 'login' | 'signup'

export function AuthDialog({ mode, onModeChange }: { mode: Mode | null; onModeChange: (mode: Mode | null) => void }) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [acceptCommunity, setAcceptCommunity] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  // Shown right after signing up, until the person confirms they've saved their login.
  const [saved, setSaved] = useState<{ username: string; password: string } | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [copied, setCopied] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!mode) return
    setPending(true)
    setError(null)
    try {
      const { user } = await sendJSON<{ user: PublicUser }>(`/api/auth/${mode}`, {
        username,
        password,
        ...(mode === 'signup' ? { acceptCommunity } : {}),
      })
      await revalidateAll()
      if (mode === 'signup') setAcceptCommunity(false)
      onModeChange(null)
      if (mode === 'signup') {
        setSaved({ username: user.username, password })
        setConfirmed(false)
        setCopied(false)
      } else {
        toast.success(`Hi again, ${user.displayName}!`)
      }
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setPending(false)
    }
  }

  function finishSignup() {
    if (!saved) return
    const { username: name } = saved
    setSaved(null)
    toast.success('Welcome! Your Poke Site is ready to decorate.')
    router.push(`/u/${name}?edit=1`)
  }

  async function copyLogin() {
    if (!saved) return
    try {
      await navigator.clipboard.writeText(`Username: ${saved.username}\nPassword: ${saved.password}`)
      setCopied(true)
    } catch {
      toast.error('Could not copy — try downloading the file instead.')
    }
  }

  function downloadLogin() {
    if (!saved) return
    const text = `Poke Me Site login\nUsername: ${saved.username}\nPassword: ${saved.password}\n\nKeep this somewhere safe. There is no password recovery.\n`
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'poke-me-login.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open) {
          setAcceptCommunity(false)
          onModeChange(null)
        }
      }}
    >
      <DialogContent className="border-2 border-border ink-shadow sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">
            {mode === 'signup' ? 'Make your Poke Site' : 'Welcome back'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'signup'
              ? 'Pick a unique username — it becomes your site address and cannot be changed yet. Username changes may be added in a future update. There is no password recovery, so you will be asked to save your login.'
              : 'Log in with your username and password.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="auth-username">Username</Label>
            <Input
              id="auth-username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={4}
              maxLength={20}
              pattern="(?:[A-Za-z0-9_]{4,20}|[rR][eE][bB])"
              title="Use 4–20 letters, numbers or underscores. @reb is reserved for the creator."
            />
            {mode === 'signup' && (
              <p className="text-xs text-muted-foreground">
                Usernames are unique and can&apos;t be changed right now.
              </p>
            )}
          </div>
          {mode === 'signup' && (
            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={acceptCommunity}
                onChange={(event) => setAcceptCommunity(event.target.checked)}
                required
              />
              <span>I accept and understand that Poke Me is a space for everyone and anyone.</span>
            </label>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending || (mode === 'signup' && !acceptCommunity)} className="h-10 border-2 border-border ink-shadow-sm">
            {pending ? 'One sec…' : mode === 'signup' ? 'Sign up' : 'Log in'}
          </Button>
          <button
            type="button"
            className="text-sm text-muted-foreground underline underline-offset-4"
            onClick={() => {
              setAcceptCommunity(false)
              onModeChange(mode === 'signup' ? 'login' : 'signup')
            }}
          >
            {mode === 'signup' ? 'Already have a site? Log in' : 'New here? Sign up'}
          </button>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={saved !== null} onOpenChange={() => { /* must be confirmed with the button */ }}>
      <DialogContent showCloseButton={false} className="border-2 border-border ink-shadow sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">Save your login now</DialogTitle>
          <DialogDescription>
            Your username and password are the <strong>only</strong> way into your Poke Site. There is no email and no
            password recovery, so if you lose them, the account is gone.
          </DialogDescription>
        </DialogHeader>
        {saved && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-lg border-2 border-border bg-muted p-3 font-mono text-sm">
            <dt className="text-muted-foreground">Username</dt>
            <dd className="break-all">{saved.username}</dd>
            <dt className="text-muted-foreground">Password</dt>
            <dd className="break-all">{saved.password}</dd>
          </dl>
        )}
        <p className="text-sm text-muted-foreground">
          Best: store them in a password manager. Or copy them or download a file and keep it somewhere private.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="border-2" onClick={copyLogin}>
            {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button type="button" variant="outline" className="border-2" onClick={downloadLogin}>
            <Download data-icon="inline-start" />
            Download .txt
          </Button>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-current"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          I saved my username and password somewhere safe.
        </label>
        <DialogFooter>
          <Button className="border-2 border-border" disabled={!confirmed} onClick={finishSignup}>
            Continue to my site
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}
