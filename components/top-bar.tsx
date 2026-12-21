'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useUI } from '@/components/app-providers'
import { BlockedUsersDialog } from '@/components/blocked-users-dialog'
import { NotificationBell } from '@/components/notification-bell'
import { useDemoUsers, useMe } from '@/hooks/use-data'
import { revalidateAll, sendJSON } from '@/lib/api'
import { ArrowLeftRight, BadgeCheck, Ban, Heart, LogOut, MessageCircle, MoreHorizontal, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { DeleteAccountDialog } from '@/components/delete-account-dialog'
import { CREATOR_USERNAME } from '@/lib/badges'

export function TopBar({ children }: { children?: React.ReactNode }) {
  const [blockedUsersOpen, setBlockedUsersOpen] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const { me } = useMe()
  const { openAuth, openChat, guestDemo, endGuestDemo, soundsEnabled, setSoundsEnabled } = useUI()
  const demoUsers = useDemoUsers()
  const router = useRouter()

  async function switchTo(userId: string, name: string) {
    try {
      await sendJSON('/api/auth/demo-switch', { userId })
      await revalidateAll()
      toast.success(`You are now ${name}`)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not switch')
    }
  }

  async function logout() {
    await sendJSON('/api/auth/logout')
    await revalidateAll()
    router.push('/')
  }

  function leaveDemo() {
    try {
      endGuestDemo()
      router.push('/')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not end the local demo')
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b-2 border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link href="/" className="font-display text-2xl leading-none text-primary">
          Poke Me!
        </Link>
        <Button variant="outline" size="sm" className="border-2" onClick={() => router.push('/posts')}>
          <Heart data-icon="inline-start" />
          Post
        </Button>
        <div className="order-last w-full md:order-none md:flex-1">{children}</div>
        <div className="ml-auto flex items-center gap-2">
          {!guestDemo && demoUsers.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="border-2 border-dashed border-primary text-primary">
                  <ArrowLeftRight data-icon="inline-start" />
                  <span className="hidden sm:inline">Demo switch user</span>
                  <span className="sm:hidden">Demo</span>
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Test accounts (no password)</DropdownMenuLabel>
                {demoUsers.map((user) => (
                  <DropdownMenuItem
                    key={user.id}
                    disabled={me?.id === user.id}
                    onClick={() => switchTo(user.id, user.displayName)}
                  >
                    <img src={user.avatar || '/placeholder.svg'} alt="" className="size-6 rounded-full border border-border object-cover" />
                    <span className="flex-1">{user.displayName}</span>
                    <span className="text-xs text-muted-foreground">@{user.username}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          )}

          {guestDemo ? (
            <>
              <span className="hidden text-xs text-muted-foreground sm:inline">Local demo · saved in this browser</span>
              <Button variant="outline" size="sm" className="border-2" onClick={leaveDemo}>
                Exit demo
              </Button>
            </>
          ) : me ? (
            <>
              <NotificationBell />
              <Button variant="outline" size="icon" className="border-2" onClick={() => openChat()} aria-label="Open chats">
                <MessageCircle />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" size="sm" className="border-2 pl-1">
                      <img src={me.avatar || '/placeholder.svg'} alt="" className="size-6 rounded-full border border-border object-cover" />
                      <span className="max-w-24 truncate">{me.displayName}</span>
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => router.push(`/u/${me.username}`)}>
                      <UserRound />
                      My Poke Site
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => router.push('/posts?scope=mine')}>
                      <Heart />
                      My Posts
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => router.push('/badges')}>
                      <BadgeCheck />
                      Badge Collection
                    </DropdownMenuItem>
                    {!me.isDemo && me.id !== 'local-demo' && me.username === CREATOR_USERNAME && (
                      <DropdownMenuItem onClick={() => router.push('/admin')}>
                        <ShieldCheck />
                        Owner Admin
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => setBlockedUsersOpen(true)}>
                      <Ban />
                      Blocked users
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  {!me.isDemo && (
                    <>
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleteAccountOpen(true)}>
                        <Trash2 />
                        Delete account
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={logout}>
                      <LogOut />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" size="icon" className="border-2" aria-label="More options">
                      <MoreHorizontal />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuCheckboxItem
                    checked={soundsEnabled}
                    onCheckedChange={(checked) => setSoundsEnabled(checked === true)}
                  >
                    Sound effects
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" className="border-2" onClick={() => openAuth('login')}>
                Log in
              </Button>
              <Button size="sm" className="border-2 border-border ink-shadow-sm" onClick={() => openAuth('signup')}>
                Sign up
              </Button>
            </>
          )}
        </div>
      </div>
      <BlockedUsersDialog open={blockedUsersOpen} onOpenChange={setBlockedUsersOpen} />
      <DeleteAccountDialog open={deleteAccountOpen} onOpenChange={setDeleteAccountOpen} />
    </header>
  )
}
