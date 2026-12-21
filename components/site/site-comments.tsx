'use client'

import Link from 'next/link'
import { useState } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { useUI } from '@/components/app-providers'
import { Button } from '@/components/ui/button'
import { useMe } from '@/hooks/use-data'
import { sendJSON } from '@/lib/api'
import { POLL, pollEvery } from '@/lib/polling'
import type { SiteComment, Theme } from '@/lib/types'

const COMMENT_LIMIT = 500

export function SiteComments({
  username,
  commentsEnabled,
  isOwner,
  isLocalDemo,
  theme,
}: {
  username: string
  commentsEnabled: boolean
  isOwner: boolean
  isLocalDemo: boolean
  theme: Theme
}) {
  const { me } = useMe()
  const { openAuth } = useUI()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const key = `/api/sites/${encodeURIComponent(username)}/comments`
  const shouldLoad = !isLocalDemo && (commentsEnabled || isOwner)
  const { data, error, isLoading, mutate } = useSWR<{ comments: SiteComment[] }>(
    shouldLoad ? key : null,
    { refreshInterval: pollEvery(POLL.comments) },
  )
  const comments = data?.comments ?? []

  if (!commentsEnabled && !isOwner) return null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const comment = text.trim()
    if (!comment) return
    setSending(true)
    try {
      await sendJSON(key, { text: comment })
      setText('')
      await mutate()
      toast.success('Comment added.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add comment.')
    } finally {
      setSending(false)
    }
  }

  async function remove(comment: SiteComment) {
    setDeletingId(comment.id)
    try {
      await sendJSON(key, { id: comment.id }, 'DELETE')
      await mutate()
      toast.success('Comment deleted.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete comment.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section
      id="comments"
      aria-labelledby="site-comments-heading"
      className="rounded-xl border-2 p-4"
      style={{ background: theme.card, borderColor: theme.border, color: theme.text, boxShadow: `4px 4px 0 0 ${theme.border}` }}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="site-comments-heading" className="font-display text-2xl">Comments</h2>
          <p className="text-xs opacity-70">Public, text-only comments. The profile owner and comment author can delete.</p>
        </div>
        {isOwner && (
          <span className="text-xs font-semibold">{commentsEnabled ? 'Enabled' : 'Disabled'}</span>
        )}
      </div>

      {isLocalDemo ? (
        <p className="text-sm opacity-75">Comments are available on published Poke Sites, not local demo profiles.</p>
      ) : (
        <>
          {!commentsEnabled && isOwner && (
            <p className="mb-3 text-sm opacity-75">Comments are off. Only you can see existing comments until you turn them on.</p>
          )}
          {isLoading ? (
            <p className="py-3 text-sm opacity-70">Loading comments…</p>
          ) : error ? (
            <p role="alert" className="py-3 text-sm text-destructive">Could not load comments: {error.message}</p>
          ) : comments.length > 0 ? (
            <ul className="mb-4 flex flex-col gap-3">
              {comments.map((comment) => {
                const canDelete = isOwner || me?.id === comment.authorId
                const profileHref = `/u/${encodeURIComponent(comment.authorUsername)}`
                return (
                  <li key={comment.id} className="flex items-start gap-3 border-t pt-3" style={{ borderColor: `${theme.border}40` }}>
                    <Link
                      href={profileHref}
                      aria-label={`Visit @${comment.authorUsername}'s Poke Site`}
                      className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <img
                        src={comment.authorAvatar || '/placeholder.svg'}
                        alt=""
                        className="size-9 rounded-full border object-cover"
                        style={{ borderColor: theme.border }}
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold">
                        <Link href={profileHref} className="hover:underline focus-visible:underline">
                          {comment.authorDisplayName}{' '}
                          <span className="font-normal opacity-65">@{comment.authorUsername}</span>
                        </Link>
                        {comment.authorIsOwner && (
                          <span className="rounded-full border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-primary">
                            OWNER
                          </span>
                        )}{' '}
                        <span className="font-normal opacity-65">· {new Date(comment.createdAt).toLocaleString()}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm">{comment.text}</p>
                    </div>
                    {canDelete && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={deletingId !== null}
                        onClick={() => remove(comment)}
                        aria-label={`Delete comment by ${comment.authorDisplayName}`}
                      >
                        {deletingId === comment.id ? 'Deleting…' : 'Delete'}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mb-4 py-3 text-center text-sm opacity-70">No comments yet.</p>
          )}

          {commentsEnabled && !isOwner && (
            me ? (
              <form onSubmit={submit} className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: `${theme.border}40` }}>
                <label htmlFor="site-comment-input" className="text-xs font-semibold">Leave a comment</label>
                <textarea
                  id="site-comment-input"
                  value={text}
                  maxLength={COMMENT_LIMIT}
                  rows={3}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Write something kind…"
                  className="rounded-md border-2 bg-background/70 px-3 py-2 text-sm text-foreground"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs opacity-65">{text.length}/{COMMENT_LIMIT}</span>
                  <Button type="submit" disabled={sending || !text.trim()} className="border-2 border-border">
                    {sending ? 'Posting…' : 'Post comment'}
                  </Button>
                </div>
              </form>
            ) : (
              <Button type="button" variant="outline" className="border-2" onClick={() => openAuth('login')}>
                Log in to leave a comment
              </Button>
            )
          )}
        </>
      )}
    </section>
  )
}
