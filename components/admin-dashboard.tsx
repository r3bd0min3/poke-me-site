'use client'

import useSWR from 'swr'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { TopBar } from '@/components/top-bar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMe } from '@/hooks/use-data'
import { sendJSON } from '@/lib/api'
import { CREATOR_USERNAME } from '@/lib/badges'
import type { AdminAuditEntry, AdminComment, AdminCustomBadge, AdminUserSummary, BadgeRarity } from '@/lib/types'

type AdminTab = 'accounts' | 'comments' | 'badges' | 'audit'

const TABS: { id: AdminTab; label: string }[] = [
  { id: 'accounts', label: 'Accounts & sites' },
  { id: 'comments', label: 'Comments' },
  { id: 'badges', label: 'Custom badges' },
  { id: 'audit', label: 'Audit log' },
]

const RARITIES: BadgeRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

export function AdminDashboard() {
  const { me, isLoading: userLoading } = useMe()
  const isOwner = me?.username === CREATOR_USERNAME && !me.isDemo && me.id !== 'local-demo'
  const [tab, setTab] = useState<AdminTab>('accounts')
  const [accountSearch, setAccountSearch] = useState('')
  const [commentSearch, setCommentSearch] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [working, setWorking] = useState(false)

  const accountsKey = isOwner ? `/api/admin?q=${encodeURIComponent(accountSearch.trim())}` : null
  const {
    data: accountData,
    error: accountError,
    isLoading: accountsLoading,
    mutate: mutateAccounts,
  } = useSWR<{ users: AdminUserSummary[] }>(accountsKey)
  const selectedUser = accountData?.users.find((user) => user.id === selectedId)

  const { data: commentData, error: commentError, mutate: mutateComments } = useSWR<{ comments: AdminComment[] }>(
    isOwner && tab === 'comments' ? `/api/admin/comments?q=${encodeURIComponent(commentSearch.trim())}` : null,
  )
  const { data: badgeData, error: badgeError, mutate: mutateBadges } = useSWR<{ badges: AdminCustomBadge[] }>(
    isOwner ? '/api/admin/badges' : null,
  )
  const { data: auditData, error: auditError } = useSWR<{ entries: AdminAuditEntry[] }>(
    isOwner && tab === 'audit' ? '/api/admin/audit' : null,
  )

  const [usernameDraft, setUsernameDraft] = useState('')
  const [suspensionReason, setSuspensionReason] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [resetConfirmation, setResetConfirmation] = useState(false)
  const [siteJson, setSiteJson] = useState('')
  const [badgeToAward, setBadgeToAward] = useState('')
  const [newBadgeTitle, setNewBadgeTitle] = useState('')
  const [newBadgeDescription, setNewBadgeDescription] = useState('')
  const [newBadgeRarity, setNewBadgeRarity] = useState<BadgeRarity>('common')
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedUser) return
    setUsernameDraft(selectedUser.username)
    setSuspensionReason(selectedUser.suspensionReason ?? '')
    setSiteJson(JSON.stringify(selectedUser.site, null, 2))
    setDeleteConfirmation('')
    setResetConfirmation(false)
    setBadgeToAward('')
  }, [selectedUser?.id, selectedUser?.username, selectedUser?.site.updatedAt])

  async function runUserAction(
    user: AdminUserSummary,
    action: string,
    values: Record<string, unknown> = {},
  ) {
    setWorking(true)
    try {
      await sendJSON(`/api/admin/users/${encodeURIComponent(user.id)}`, { action, ...values }, 'PATCH')
      if (action === 'delete') {
        setSelectedId('')
        setDeleteConfirmation('')
        toast.success(`@${user.username} was permanently deleted.`)
      } else {
        toast.success('Admin change saved.')
      }
      await mutateAccounts()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not complete the admin action.')
    } finally {
      setWorking(false)
    }
  }

  async function saveSite() {
    if (!selectedUser) return
    let site: unknown
    try {
      site = JSON.parse(siteJson)
    } catch {
      toast.error('The site editor contains invalid JSON.')
      return
    }
    await runUserAction(selectedUser, 'update-site', { site })
  }

  async function createBadge(event: React.FormEvent) {
    event.preventDefault()
    setWorking(true)
    try {
      await sendJSON('/api/admin/badges', {
        title: newBadgeTitle,
        description: newBadgeDescription,
        rarity: newBadgeRarity,
      })
      setNewBadgeTitle('')
      setNewBadgeDescription('')
      toast.success('Custom badge created.')
      await mutateBadges()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create the badge.')
    } finally {
      setWorking(false)
    }
  }

  async function removeComment(comment: AdminComment) {
    setWorking(true)
    try {
      await sendJSON('/api/admin/comments', { id: comment.id }, 'DELETE')
      setDeletingCommentId(null)
      toast.success('Comment deleted.')
      await mutateComments()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete the comment.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="min-h-dvh polka">
      <TopBar />
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8">
        <header className="rounded-xl border-2 border-border bg-card p-5 ink-shadow">
          <p className="text-xs font-bold tracking-[.25em] text-primary uppercase">Restricted console</p>
          <h1 className="font-display text-4xl">Owner Admin</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Account actions, site editing, moderation, custom badges, and an audit history. Access is checked on every server request.
          </p>
        </header>

        {userLoading ? (
          <p className="py-12 text-center text-muted-foreground">Checking owner access…</p>
        ) : !isOwner ? (
          <section role="alert" className="rounded-xl border-2 border-destructive bg-card p-5 text-center text-destructive">
            Owner access required. Sign in with the @{CREATOR_USERNAME} account.
          </section>
        ) : (
          <>
            <nav aria-label="Admin tools" className="flex flex-wrap gap-2">
              {TABS.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant={tab === item.id ? 'default' : 'outline'}
                  className="border-2 border-border"
                  aria-pressed={tab === item.id}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </nav>

            {tab === 'accounts' && (
              <section className="grid items-start gap-4 lg:grid-cols-[minmax(250px,340px)_1fr]">
                <div className="rounded-xl border-2 border-border bg-card p-4">
                  <label htmlFor="admin-account-search" className="mb-2 block font-display text-xl">Find an account</label>
                  <Input
                    id="admin-account-search"
                    value={accountSearch}
                    onChange={(event) => setAccountSearch(event.target.value)}
                    maxLength={80}
                    placeholder="Search username or display name"
                    className="border-2"
                  />
                  {accountError ? (
                    <p role="alert" className="mt-3 text-sm text-destructive">{accountError.message}</p>
                  ) : accountsLoading ? (
                    <p className="py-4 text-sm text-muted-foreground">Loading accounts…</p>
                  ) : (
                    <ul className="mt-3 flex max-h-[65vh] flex-col gap-2 overflow-auto">
                      {(accountData?.users ?? []).map((user) => (
                        <li key={user.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedId(user.id)}
                            aria-pressed={user.id === selectedId}
                            className={`flex w-full items-center gap-2 rounded-lg border-2 p-2 text-left ${user.id === selectedId ? 'border-primary bg-primary/10' : 'border-border/50 hover:bg-muted'}`}
                          >
                            <img src={user.avatar || '/placeholder.svg'} alt="" className="size-9 rounded-full border object-cover" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{user.displayName}</span>
                              <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
                            </span>
                            {user.suspendedAt !== null && <span className="text-[10px] font-bold text-destructive">SUSPENDED</span>}
                          </button>
                        </li>
                      ))}
                      {accountData?.users.length === 0 && <li className="py-4 text-center text-sm text-muted-foreground">No accounts found.</li>}
                    </ul>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">Search results are limited to the newest 100 matches.</p>
                </div>

                {!selectedUser ? (
                  <div className="rounded-xl border-2 border-border bg-card p-6 text-center text-muted-foreground">
                    Select an account to manage its profile and permissions.
                  </div>
                ) : (
                  <div className="flex min-w-0 flex-col gap-4">
                    <section className="rounded-xl border-2 border-border bg-card p-4">
                      <div className="mb-4 flex items-center gap-3">
                        <img src={selectedUser.avatar || '/placeholder.svg'} alt="" className="size-12 rounded-full border-2 border-border object-cover" />
                        <div>
                          <h2 className="font-display text-2xl">{selectedUser.displayName}</h2>
                          <p className="text-sm text-muted-foreground">@{selectedUser.username} · joined {new Date(selectedUser.createdAt).toLocaleDateString()}{selectedUser.isDemo ? ' · demo' : ''}</p>
                        </div>
                      </div>
                      <div className="grid gap-4 xl:grid-cols-2">
                        <form
                          className="flex flex-col gap-2 rounded-lg border border-border/60 p-3"
                          onSubmit={(event) => {
                            event.preventDefault()
                            void runUserAction(selectedUser, 'rename', { username: usernameDraft })
                          }}
                        >
                          <label htmlFor="admin-rename" className="text-sm font-bold">Change username</label>
                          <Input id="admin-rename" value={usernameDraft} onChange={(event) => setUsernameDraft(event.target.value)} maxLength={20} className="border-2" />
                          <Button type="submit" variant="outline" className="w-fit border-2" disabled={working || selectedUser.username === CREATOR_USERNAME}>
                            Save username
                          </Button>
                          {selectedUser.username === CREATOR_USERNAME && <p className="text-xs text-muted-foreground">The owner username is protected.</p>}
                        </form>

                        <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
                          <h3 className="text-sm font-bold">Account access</h3>
                          {selectedUser.suspendedAt === null ? (
                            <>
                              <label htmlFor="admin-suspend-reason" className="text-xs text-muted-foreground">Permanent suspension reason</label>
                              <textarea
                                id="admin-suspend-reason"
                                value={suspensionReason}
                                onChange={(event) => setSuspensionReason(event.target.value)}
                                maxLength={200}
                                rows={2}
                                className="rounded-md border-2 border-input bg-background px-3 py-2 text-sm"
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                className="w-fit border-2"
                                disabled={working || selectedUser.id === me?.id || !suspensionReason.trim()}
                                onClick={() => void runUserAction(selectedUser, 'suspend', { reason: suspensionReason })}
                              >
                                Suspend permanently
                              </Button>
                              <p className="text-xs text-muted-foreground">Suspension closes active sessions and remains until manually restored.</p>
                            </>
                          ) : (
                            <>
                              <p className="text-sm text-destructive">Suspended {new Date(selectedUser.suspendedAt).toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">Reason: {selectedUser.suspensionReason}</p>
                              <Button type="button" className="w-fit border-2 border-border" disabled={working} onClick={() => void runUserAction(selectedUser, 'restore')}>
                                Restore account
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 rounded-lg border border-destructive/40 p-3">
                        <h3 className="text-sm font-bold text-destructive">Permanently delete account</h3>
                        <p className="text-xs text-muted-foreground">This permanently removes the account and its stored media. Type @{selectedUser.username} to confirm.</p>
                        <Input
                          aria-label="Type username to confirm account deletion"
                          value={deleteConfirmation}
                          onChange={(event) => setDeleteConfirmation(event.target.value)}
                          placeholder={`@${selectedUser.username}`}
                          className="border-2"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          className="w-fit border-2"
                          disabled={working || selectedUser.id === me?.id || deleteConfirmation !== `@${selectedUser.username}`}
                          onClick={() => void runUserAction(selectedUser, 'delete')}
                        >
                          Delete account permanently
                        </Button>
                      </div>
                    </section>

                    <section className="rounded-xl border-2 border-border bg-card p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-2xl">Edit Poke Site</h2>
                          <p className="text-xs text-muted-foreground">Advanced JSON editor for all site fields. Invalid data is rejected by the server.</p>
                        </div>
                        {resetConfirmation ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-destructive">Reset all profile content?</span>
                            <Button type="button" variant="destructive" size="sm" disabled={working} onClick={() => void runUserAction(selectedUser, 'reset-site').then(() => setResetConfirmation(false))}>Confirm reset</Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => setResetConfirmation(false)}>Cancel</Button>
                          </div>
                        ) : (
                          <Button type="button" variant="outline" size="sm" className="border-2" disabled={working} onClick={() => setResetConfirmation(true)}>Reset site</Button>
                        )}
                      </div>
                      <textarea
                        aria-label="Poke Site JSON editor"
                        value={siteJson}
                        onChange={(event) => setSiteJson(event.target.value)}
                        spellCheck={false}
                        rows={24}
                        className="mt-3 w-full rounded-md border-2 border-input bg-background p-3 font-mono text-xs"
                      />
                      <Button type="button" className="mt-2 border-2 border-border" disabled={working} onClick={() => void saveSite()}>
                        Save site changes
                      </Button>
                    </section>

                    <section className="rounded-xl border-2 border-border bg-card p-4">
                      <h2 className="font-display text-2xl">Custom badge awards</h2>
                      <p className="mb-3 text-xs text-muted-foreground">Award or revoke an existing custom badge for this account.</p>
                      <div className="flex flex-wrap gap-2">
                        <select
                          aria-label="Custom badge to award"
                          value={badgeToAward}
                          onChange={(event) => setBadgeToAward(event.target.value)}
                          className="min-w-48 rounded-md border-2 border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="">Choose a custom badge</option>
                          {(badgeData?.badges ?? []).map((badge) => <option key={badge.id} value={badge.id}>{badge.title}</option>)}
                        </select>
                        <Button type="button" className="border-2 border-border" disabled={working || !badgeToAward} onClick={() => void runUserAction(selectedUser, 'grant-badge', { badgeId: badgeToAward })}>
                          Award badge
                        </Button>
                        <Button type="button" variant="outline" className="border-2" disabled={working || !badgeToAward} onClick={() => void runUserAction(selectedUser, 'revoke-badge', { badgeId: badgeToAward })}>
                          Revoke badge
                        </Button>
                      </div>
                      {badgeError && <p role="alert" className="mt-2 text-sm text-destructive">Could not load custom badges: {badgeError.message}</p>}
                      {!badgeData?.badges.length && <p className="mt-2 text-xs text-muted-foreground">Create a custom badge in the Custom badges tab first.</p>}
                    </section>
                  </div>
                )}
              </section>
            )}

            {tab === 'comments' && (
              <section className="rounded-xl border-2 border-border bg-card p-4">
                <div className="mb-4">
                  <h2 className="font-display text-2xl">Comment moderation</h2>
                  <p className="mb-3 text-sm text-muted-foreground">Search by comment text, author, or site owner. Deletions are permanent.</p>
                  <Input value={commentSearch} onChange={(event) => setCommentSearch(event.target.value)} maxLength={80} placeholder="Search comments" className="border-2" />
                </div>
                {commentError ? (
                  <p role="alert" className="text-sm text-destructive">{commentError.message}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {(commentData?.comments ?? []).map((comment) => (
                      <li key={comment.id} className="flex flex-wrap items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-muted-foreground">
                            @{comment.authorUsername} on @{comment.siteOwnerUsername} · {new Date(comment.createdAt).toLocaleString()}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{comment.text}</p>
                        </div>
                        {deletingCommentId === comment.id ? (
                          <div className="flex gap-2">
                            <Button size="sm" variant="destructive" disabled={working} onClick={() => void removeComment(comment)}>Confirm</Button>
                            <Button size="sm" variant="outline" onClick={() => setDeletingCommentId(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <Button size="sm" variant="destructive" disabled={working} onClick={() => setDeletingCommentId(comment.id)}>Delete</Button>
                        )}
                      </li>
                    ))}
                    {commentData?.comments.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No comments found.</li>}
                  </ul>
                )}
              </section>
            )}

            {tab === 'badges' && (
              <section className="grid items-start gap-4 lg:grid-cols-[minmax(280px,420px)_1fr]">
                <form className="flex flex-col gap-3 rounded-xl border-2 border-border bg-card p-4" onSubmit={(event) => void createBadge(event)}>
                  <h2 className="font-display text-2xl">Create a custom badge</h2>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Badge name
                    <Input value={newBadgeTitle} onChange={(event) => setNewBadgeTitle(event.target.value)} maxLength={36} required className="border-2 font-normal" />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Description
                    <textarea value={newBadgeDescription} onChange={(event) => setNewBadgeDescription(event.target.value)} maxLength={200} required rows={3} className="rounded-md border-2 border-input bg-background px-3 py-2 text-sm font-normal" />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Rarity
                    <select value={newBadgeRarity} onChange={(event) => setNewBadgeRarity(event.target.value as BadgeRarity)} className="rounded-md border-2 border-input bg-background px-3 py-2 text-sm font-normal">
                      {RARITIES.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                    </select>
                  </label>
                  <Button type="submit" className="w-fit border-2 border-border" disabled={working}>Create badge</Button>
                  {badgeError && <p role="alert" className="text-sm text-destructive">{badgeError.message}</p>}
                </form>
                <section className="rounded-xl border-2 border-border bg-card p-4">
                  <h2 className="font-display text-2xl">Badge catalog</h2>
                  <p className="mb-3 text-sm text-muted-foreground">Custom badges appear in an account&apos;s collection after being awarded.</p>
                  <ul className="flex flex-col gap-2">
                    {(badgeData?.badges ?? []).map((badge) => (
                      <li key={badge.id} className="rounded-lg border border-border/60 p-3">
                        <div className="flex flex-wrap justify-between gap-2">
                          <strong>{badge.title}</strong>
                          <span className="text-xs uppercase text-primary">{badge.rarity} · {badge.recipients} awarded</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{badge.description}</p>
                      </li>
                    ))}
                    {badgeData?.badges.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No custom badges created yet.</li>}
                  </ul>
                </section>
              </section>
            )}

            {tab === 'audit' && (
              <section className="rounded-xl border-2 border-border bg-card p-4">
                <h2 className="font-display text-2xl">Admin audit log</h2>
                <p className="mb-3 text-sm text-muted-foreground">Recent owner actions. Sensitive profile content and comment text are not copied into the log.</p>
                {auditError ? (
                  <p role="alert" className="text-sm text-destructive">{auditError.message}</p>
                ) : (
                  <ol className="flex flex-col divide-y divide-border">
                    {(auditData?.entries ?? []).map((entry) => (
                      <li key={entry.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
                        <span><strong>{entry.action.replace(/\./g, ' ')}</strong> · @{entry.targetUsername}</span>
                        <span className="text-xs text-muted-foreground">by @{entry.actorUsername} · {new Date(entry.createdAt).toLocaleString()}</span>
                      </li>
                    ))}
                    {auditData?.entries.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No admin actions yet.</li>}
                  </ol>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
