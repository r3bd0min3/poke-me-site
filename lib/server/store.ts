import 'server-only'
import { and, count, desc, eq, ilike, inArray, isNull, notInArray, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { DEFAULT_THEME, buildSearchText, isStandardSexuality, newId } from '../site-utils'
import type {
  AdminAuditEntry,
  AdminComment,
  AdminUserSummary,
  AppNotification,
  BadgeDefinition,
  BadgeCollectionEntry,
  BadgeMetric,
  BadgeRarity,
  BlockedUser,
  ChatMessage,
  ChatSummary,
  EditableSite,
  PokeSite,
  PokeStatus,
  PublicUser,
  SiteComment,
  SitePreview,
} from '../types'
import { BADGE_BY_ID, BADGE_DEFINITIONS, CREATOR_BADGE, CREATOR_USERNAME } from '../badges'
import { db } from './db'
import {
  adminAuditLog,
  customBadges,
  messages,
  notifications,
  pokes,
  sessions,
  siteComments,
  sites,
  threads,
  userBadges,
  userBlocks,
  users,
} from './db/schema'
import { hashPassword } from './password'

const commentOwnerUsers = alias(users, 'comment_owner')

export type UserRecord = typeof users.$inferSelect

export class UsernameTakenError extends Error {}

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } }
  return e?.code === '23505' || e?.cause?.code === '23505'
}

export async function listAdminUsers(query: string): Promise<AdminUserSummary[]> {
  const search = query.trim()
  const where = search
    ? or(ilike(users.username, `%${search}%`), ilike(sites.displayName, `%${search}%`))
    : undefined
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: sites.displayName,
      avatar: sites.avatar,
      createdAt: users.createdAt,
      isDemo: users.isDemo,
      suspendedAt: users.suspendedAt,
      suspensionReason: users.suspensionReason,
      site: sites,
    })
    .from(users)
    .innerJoin(sites, eq(sites.userId, users.id))
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(100)
  return rows.map(({ site, ...user }) => ({ ...user, site: rowToSite(site) }))
}

export async function renameUserAccount(userId: string, username: string): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1)
      const [site] = await tx.select().from(sites).where(eq(sites.userId, userId)).limit(1)
      if (!user || !site || user.username === CREATOR_USERNAME) return false
      const nextSite = rowToSite({ ...site, username })
      await tx.update(users).set({ username }).where(eq(users.id, userId))
      await tx
        .update(sites)
        .set({ username, searchText: buildSearchText(nextSite) })
        .where(eq(sites.userId, userId))
      return true
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new UsernameTakenError()
    throw error
  }
}

export async function suspendUserAccount(userId: string, reason: string): Promise<boolean> {
  const [user] = await db.select({ username: users.username }).from(users).where(eq(users.id, userId)).limit(1)
  if (!user || user.username === CREATOR_USERNAME) return false
  const now = Date.now()
  await db.transaction(async (tx) => {
    await tx.update(users).set({ suspendedAt: now, suspensionReason: reason }).where(eq(users.id, userId))
    await tx.delete(sessions).where(eq(sessions.userId, userId))
  })
  return true
}

export async function restoreUserAccount(userId: string): Promise<boolean> {
  const [user] = await db.select({ username: users.username }).from(users).where(eq(users.id, userId)).limit(1)
  if (!user || user.username === CREATOR_USERNAME) return false
  await db.update(users).set({ suspendedAt: null, suspensionReason: null }).where(eq(users.id, userId))
  return true
}

const orderedPair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a])

type BadgeCounts = Record<BadgeMetric, number>

async function getBadgeCounts(userId: string): Promise<BadgeCounts> {
  const [commentRows, givenRows, receivedRows] = await Promise.all([
    db.select({ total: count() }).from(siteComments).where(eq(siteComments.authorId, userId)),
    db.select({ total: count() }).from(pokes).where(eq(pokes.fromId, userId)),
    db.select({ total: count() }).from(pokes).where(eq(pokes.toId, userId)),
  ])
  return {
    comments: commentRows[0]?.total ?? 0,
    pokesGiven: givenRows[0]?.total ?? 0,
    pokesReceived: receivedRows[0]?.total ?? 0,
  }
}

function isProgressBadgeKind(kind: string): kind is BadgeMetric {
  return kind === 'comments' || kind === 'pokesGiven' || kind === 'pokesReceived'
}

async function awardProgressBadges(userId: string, counts?: BadgeCounts) {
  const progress = counts ?? (await getBadgeCounts(userId))
  const earned = BADGE_DEFINITIONS.filter(
    (badge) => isProgressBadgeKind(badge.kind) && badge.threshold !== undefined && progress[badge.kind] >= badge.threshold,
  )
  if (earned.length === 0) return
  await db.transaction(async (tx) => {
    const earnedAt = Date.now()
    const newlyEarned = await tx
      .insert(userBadges)
      .values(earned.map((badge) => ({ userId, badgeId: badge.id, earnedAt })))
      .onConflictDoNothing()
      .returning({ badgeId: userBadges.badgeId })
    if (newlyEarned.length === 0) return

    await tx.insert(notifications).values(
      newlyEarned.map(({ badgeId }) => {
        const badge = BADGE_BY_ID.get(badgeId)
        if (!badge) throw new Error(`Missing badge definition for ${badgeId}`)
        return {
          id: newId('n'),
          userId,
          fromUserId: userId,
          type: 'badge_earned' as const,
          threadId: null,
          badgeTitle: badge.title,
          createdAt: earnedAt,
          read: false,
        }
      }),
    )
  })
}

function rowToSite(row: typeof sites.$inferSelect): PokeSite {
  const { schemaVersion: _version, searchText: _search, ...site } = row
  return site
}

const publicUserColumns = {
  id: users.id,
  username: users.username,
  displayName: sites.displayName,
  avatar: sites.avatar,
  isDemo: users.isDemo,
}

/* ------------------------------ users & sites ------------------------------ */

export async function toPublicUser(userId: string): Promise<PublicUser | null> {
  const [row] = await db
    .select(publicUserColumns)
    .from(users)
    .innerJoin(sites, eq(sites.userId, users.id))
    .where(and(eq(users.id, userId), isNull(users.suspendedAt)))
    .limit(1)
  return row ?? null
}

export async function listDemoUsers(): Promise<PublicUser[]> {
  return db
    .select(publicUserColumns)
    .from(users)
    .innerJoin(sites, eq(sites.userId, users.id))
    .where(and(eq(users.isDemo, true), isNull(users.suspendedAt)))
    .orderBy(users.createdAt)
}

export async function getUserById(id: string): Promise<UserRecord | undefined> {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
  return row
}

export async function deleteUserAccount(id: string): Promise<boolean> {
  const [deleted] = await db
    .delete(users)
    .where(and(eq(users.id, id), ne(users.username, CREATOR_USERNAME)))
    .returning({ id: users.id })
  return Boolean(deleted)
}

export async function findUserByUsername(username: string): Promise<UserRecord | undefined> {
  const [row] = await db.select().from(users).where(eq(users.username, username.toLowerCase())).limit(1)
  return row
}

export async function createUser(username: string, password: string): Promise<UserRecord> {
  if (username.toLowerCase() === CREATOR_USERNAME) throw new UsernameTakenError()
  const betaBadge = BADGE_BY_ID.get('beta-tester')
  if (!betaBadge) throw new Error('Missing beta-tester badge definition')
  const now = Date.now()
  const user: UserRecord = {
    id: newId('u'),
    username: username.toLowerCase(),
    ...hashPassword(password),
    isDemo: false,
    suspendedAt: null,
    suspensionReason: null,
    createdAt: now,
  }
  const site: PokeSite = {
    userId: user.id,
    username: user.username,
    displayName: username,
    avatar: '',
    bio: '',
    age: null,
    pronouns: '',
    sexuality: '',
    sexualityFlag: 'rainbow',
    customSexualityImage: '',
    showSexualityFlag: true,
    showPokeCount: true,
    commentsEnabled: false,
    languages: [],
    mbti: '',
    avatarShape: 'circle',
    fandoms: [],
    tags: [],
    socials: [],
    otherLinks: [],
    displayBadges: ['beta-tester'],
    theme: { ...DEFAULT_THEME },
    blocks: [
      { id: newId(), type: 'text', width: 6, content: `hi, i'm ${username}! this is my free edit tab ♡`, font: 'cute', size: 'lg', align: 'center' },
    ],
    overlays: [],
    updatedAt: now,
  }
  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values(user)
      await tx.insert(sites).values({ ...site, searchText: buildSearchText(site) })
      await tx.insert(userBadges).values({ userId: user.id, badgeId: betaBadge.id, earnedAt: now })
      await tx.insert(notifications).values({
        id: newId('n'),
        userId: user.id,
        fromUserId: user.id,
        type: 'badge_earned',
        threadId: null,
        badgeTitle: betaBadge.title,
        createdAt: now,
        read: false,
      })
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new UsernameTakenError()
    throw error
  }
  return user
}

export async function getSite(userId: string): Promise<PokeSite | null> {
  const [row] = await db.select().from(sites).where(eq(sites.userId, userId)).limit(1)
  return row ? rowToSite(row) : null
}

export async function getAge(userId: string): Promise<number | null> {
  const [row] = await db.select({ age: sites.age }).from(sites).where(eq(sites.userId, userId)).limit(1)
  return row?.age ?? null
}

export async function getReceivedPokeCount(userId: string): Promise<number> {
  const [row] = await db.select({ total: count() }).from(pokes).where(eq(pokes.toId, userId))
  return row?.total ?? 0
}

export async function getBadgeCollection(userId: string): Promise<BadgeCollectionEntry[]> {
  const [counts, site, user] = await Promise.all([getBadgeCounts(userId), getSite(userId), getUserById(userId)])
  await awardProgressBadges(userId, counts)
  const [earnedRows, customRows] = await Promise.all([
    db.select().from(userBadges).where(eq(userBadges.userId, userId)),
    db
      .select({
        id: customBadges.id,
        title: customBadges.title,
        description: customBadges.description,
        rarity: customBadges.rarity,
        earnedAt: userBadges.earnedAt,
      })
      .from(customBadges)
      .innerJoin(
        userBadges,
        and(eq(userBadges.badgeId, customBadges.id), eq(userBadges.userId, userId)),
      )
      .orderBy(desc(customBadges.createdAt)),
  ])
  const earnedById = new Map(earnedRows.map((row) => [row.badgeId, row.earnedAt]))
  const definitions = [
    ...(user?.username === CREATOR_USERNAME ? [CREATOR_BADGE] : []),
    ...BADGE_DEFINITIONS,
    ...customRows.map((badge) => ({ ...badge, kind: 'custom' as const })),
  ]

  return definitions.map((badge) => {
    const earnedAt =
      badge.kind === 'creator'
        ? (user?.createdAt ?? null)
        : (badge.kind === 'custom' ? (customRows.find((row) => row.id === badge.id)?.earnedAt ?? null) : (earnedById.get(badge.id) ?? null))
    const current = isProgressBadgeKind(badge.kind) ? counts[badge.kind] : earnedAt === null ? 0 : 1
    return {
      ...badge,
      earned: earnedAt !== null,
      current,
      earnedAt,
      displayed: badge.kind === 'creator' || (site?.displayBadges.includes(badge.id) ?? false),
    }
  })
}

export async function listDisplayedBadges(userId: string): Promise<BadgeDefinition[]> {
  const site = await getSite(userId)
  const displayIds = site?.displayBadges ?? []
  if (displayIds.length === 0) return []
  const selected = new Set(displayIds)
  const customRows = await db
    .select({
      id: customBadges.id,
      title: customBadges.title,
      description: customBadges.description,
      rarity: customBadges.rarity,
    })
    .from(customBadges)
    .innerJoin(
      userBadges,
      and(eq(userBadges.badgeId, customBadges.id), eq(userBadges.userId, userId)),
    )
    .where(inArray(customBadges.id, displayIds))
  return [
    ...BADGE_DEFINITIONS.filter((badge) => selected.has(badge.id)),
    ...customRows.map((badge) => ({ ...badge, kind: 'custom' as const })),
  ]
}

export async function listAdminBadges() {
  const [badges, counts] = await Promise.all([
    db.select().from(customBadges).orderBy(desc(customBadges.createdAt)),
    db.select({ badgeId: userBadges.badgeId, total: count() }).from(userBadges).groupBy(userBadges.badgeId),
  ])
  const recipients = new Map(counts.map((row) => [row.badgeId, row.total]))
  return badges.map(({ createdBy: _createdBy, ...badge }) => ({
    ...badge,
    kind: 'custom' as const,
    recipients: recipients.get(badge.id) ?? 0,
  }))
}

export async function createCustomBadge(
  actorId: string,
  title: string,
  description: string,
  rarity: BadgeRarity,
) {
  const badge = {
    id: `custom-${newId('badge')}`,
    title,
    description,
    rarity,
    createdBy: actorId,
    createdAt: Date.now(),
  }
  await db.insert(customBadges).values(badge)
  return badge
}

export async function grantCustomBadge(
  userId: string,
  badgeId: string,
  awardedById: string,
): Promise<'granted' | 'already_earned' | 'not_found'> {
  const [badge] = await db
    .select({ id: customBadges.id, title: customBadges.title })
    .from(customBadges)
    .where(eq(customBadges.id, badgeId))
    .limit(1)
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1)
  if (!badge || !user) return 'not_found'
  return db.transaction(async (tx) => {
    const earnedAt = Date.now()
    const [inserted] = await tx
      .insert(userBadges)
      .values({ userId, badgeId, earnedAt })
      .onConflictDoNothing()
      .returning({ badgeId: userBadges.badgeId })
    if (!inserted) return 'already_earned'
    await tx.insert(notifications).values({
      id: newId('n'),
      userId,
      fromUserId: awardedById,
      type: 'custom_badge_awarded',
      threadId: null,
      badgeTitle: badge.title,
      createdAt: earnedAt,
      read: false,
    })
    return 'granted'
  })
}

export async function revokeCustomBadge(userId: string, badgeId: string): Promise<boolean> {
  const [badge] = await db.select({ id: customBadges.id }).from(customBadges).where(eq(customBadges.id, badgeId)).limit(1)
  if (!badge) return false
  const [deleted] = await db
    .delete(userBadges)
    .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)))
    .returning({ badgeId: userBadges.badgeId })
  return Boolean(deleted)
}

export async function writeAdminAudit(
  actorId: string,
  action: string,
  targetUserId: string,
  targetUsername: string,
  details: Record<string, string | number | boolean | null> = {},
) {
  await db.insert(adminAuditLog).values({
    id: newId('audit'),
    actorId,
    action,
    targetUserId,
    targetUsername,
    details,
    createdAt: Date.now(),
  })
}

export async function listAdminAudit(limit = 100): Promise<AdminAuditEntry[]> {
  return db
    .select({
      id: adminAuditLog.id,
      actorUsername: users.username,
      action: adminAuditLog.action,
      targetUserId: adminAuditLog.targetUserId,
      targetUsername: adminAuditLog.targetUsername,
      details: adminAuditLog.details,
      createdAt: adminAuditLog.createdAt,
    })
    .from(adminAuditLog)
    .innerJoin(users, eq(users.id, adminAuditLog.actorId))
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(limit)
}

export async function listAdminComments(query: string): Promise<AdminComment[]> {
  const search = query.trim()
  const where = search
    ? or(
        ilike(siteComments.text, `%${search}%`),
        ilike(users.username, `%${search}%`),
        ilike(commentOwnerUsers.username, `%${search}%`),
      )
    : undefined
  return db
    .select({
      id: siteComments.id,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: sites.displayName,
      siteOwnerId: siteComments.siteOwnerId,
      siteOwnerUsername: commentOwnerUsers.username,
      text: siteComments.text,
      createdAt: siteComments.createdAt,
    })
    .from(siteComments)
    .innerJoin(users, eq(users.id, siteComments.authorId))
    .innerJoin(sites, eq(sites.userId, siteComments.authorId))
    .innerJoin(commentOwnerUsers, eq(commentOwnerUsers.id, siteComments.siteOwnerId))
    .where(where)
    .orderBy(desc(siteComments.createdAt))
    .limit(100)
}

export async function deleteAdminComment(commentId: string): Promise<AdminComment | null> {
  const [comment] = await db
    .select({
      id: siteComments.id,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: sites.displayName,
      siteOwnerId: siteComments.siteOwnerId,
      siteOwnerUsername: commentOwnerUsers.username,
      text: siteComments.text,
      createdAt: siteComments.createdAt,
    })
    .from(siteComments)
    .innerJoin(users, eq(users.id, siteComments.authorId))
    .innerJoin(sites, eq(sites.userId, siteComments.authorId))
    .innerJoin(commentOwnerUsers, eq(commentOwnerUsers.id, siteComments.siteOwnerId))
    .where(eq(siteComments.id, commentId))
    .limit(1)
  if (!comment) return null
  await db.delete(siteComments).where(eq(siteComments.id, commentId))
  return comment
}

export async function listSiteComments(siteOwnerId: string, viewerId: string | null): Promise<SiteComment[]> {
  const principals = new Set([siteOwnerId, ...(viewerId ? [viewerId] : [])])
  const blockRows = await db
    .select({ blockerId: userBlocks.blockerId, blockedId: userBlocks.blockedId })
    .from(userBlocks)
    .where(
      viewerId
        ? or(
            eq(userBlocks.blockerId, siteOwnerId),
            eq(userBlocks.blockedId, siteOwnerId),
            eq(userBlocks.blockerId, viewerId),
            eq(userBlocks.blockedId, viewerId),
          )
        : or(eq(userBlocks.blockerId, siteOwnerId), eq(userBlocks.blockedId, siteOwnerId)),
    )
  const hiddenAuthors = new Set<string>()
  for (const block of blockRows) {
    if (principals.has(block.blockerId)) hiddenAuthors.add(block.blockedId)
    if (principals.has(block.blockedId)) hiddenAuthors.add(block.blockerId)
  }
  const where = hiddenAuthors.size
    ? and(eq(siteComments.siteOwnerId, siteOwnerId), notInArray(siteComments.authorId, [...hiddenAuthors]))
    : eq(siteComments.siteOwnerId, siteOwnerId)
  const rows = await db
    .select({
      id: siteComments.id,
      authorId: siteComments.authorId,
      authorUsername: users.username,
      authorDisplayName: sites.displayName,
      authorAvatar: sites.avatar,
      authorIsOwner: sql<boolean>`${users.username} = ${CREATOR_USERNAME}`,
      text: siteComments.text,
      createdAt: siteComments.createdAt,
    })
    .from(siteComments)
    .innerJoin(users, eq(users.id, siteComments.authorId))
    .innerJoin(sites, eq(sites.userId, siteComments.authorId))
    .where(and(where, isNull(users.suspendedAt)))
    .orderBy(desc(siteComments.createdAt))
    .limit(50)
  return rows
}

export async function createSiteComment(siteOwnerId: string, authorId: string, text: string) {
  await db.insert(siteComments).values({
    id: newId('c'),
    siteOwnerId,
    authorId,
    text,
    createdAt: Date.now(),
  })
  await awardProgressBadges(authorId)
}

export async function deleteSiteComment(
  commentId: string,
  siteOwnerId: string,
  viewerId: string,
): Promise<'deleted' | 'not_found' | 'forbidden'> {
  const [comment] = await db
    .select({ authorId: siteComments.authorId, siteOwnerId: siteComments.siteOwnerId })
    .from(siteComments)
    .where(and(eq(siteComments.id, commentId), eq(siteComments.siteOwnerId, siteOwnerId)))
    .limit(1)
  if (!comment) return 'not_found'
  if (comment.authorId !== viewerId && comment.siteOwnerId !== viewerId) return 'forbidden'
  await db.delete(siteComments).where(eq(siteComments.id, commentId))
  return 'deleted'
}

export async function saveSite(userId: string, update: EditableSite): Promise<PokeSite | null> {
  const current = await getSite(userId)
  if (!current) return null
  const { displayBadges: _displayBadges, ...siteUpdate } = update
  const next: PokeSite = { ...current, ...siteUpdate, updatedAt: Date.now() }
  await db
    .update(sites)
    .set({ ...siteUpdate, searchText: buildSearchText(next), updatedAt: next.updatedAt })
    .where(eq(sites.userId, userId))
  return next
}

export async function resetUserSite(userId: string): Promise<PokeSite | null> {
  const [user, current] = await Promise.all([getUserById(userId), getSite(userId)])
  if (!user || !current) return null
  return saveSite(userId, {
    displayName: user.username,
    avatar: '',
    bio: '',
    age: null,
    pronouns: '',
    sexuality: '',
    sexualityFlag: 'rainbow',
    customSexualityImage: '',
    showSexualityFlag: true,
    showPokeCount: true,
    commentsEnabled: false,
    languages: [],
    mbti: '',
    avatarShape: 'circle',
    fandoms: [],
    tags: [],
    socials: [],
    otherLinks: [],
    displayBadges: current.displayBadges,
    theme: { ...DEFAULT_THEME },
    blocks: [
      {
        id: newId(),
        type: 'text',
        width: 6,
        content: `hi, i'm ${user.username}! this is my free edit tab ♡`,
        font: 'cute',
        size: 'lg',
        align: 'center',
      },
    ],
    overlays: [],
  })
}

export async function saveDisplayedBadges(userId: string, requestedIds: string[]): Promise<string[]> {
  const earnedRows = await db.select({ badgeId: userBadges.badgeId }).from(userBadges).where(eq(userBadges.userId, userId))
  const earnedBadgeIds = new Set(earnedRows.map((badge) => badge.badgeId))
  const displayBadges = [...new Set(requestedIds)].filter((badgeId) => earnedBadgeIds.has(badgeId))
  await db.update(sites).set({ displayBadges, updatedAt: Date.now() }).where(eq(sites.userId, userId))
  return displayBadges
}

/* ---------------------------- blocks, pokes, chats ---------------------------- */

export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  const [row] = await db
    .select({ blocker: userBlocks.blockerId })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, a), eq(userBlocks.blockedId, b)),
        and(eq(userBlocks.blockerId, b), eq(userBlocks.blockedId, a)),
      ),
    )
    .limit(1)
  return !!row
}

export async function findThread(a: string, b: string) {
  const [lo, hi] = orderedPair(a, b)
  const [row] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.userA, lo), eq(threads.userB, hi)))
    .limit(1)
  return row
}

export async function getThread(id: string) {
  const [row] = await db.select().from(threads).where(eq(threads.id, id)).limit(1)
  return row
}

export async function getPokeStatus(viewerId: string | null, targetId: string): Promise<PokeStatus> {
  if (!viewerId) return 'none'
  if (viewerId === targetId) return 'self'
  const rows = await db
    .select({ fromId: pokes.fromId })
    .from(pokes)
    .where(
      or(
        and(eq(pokes.fromId, viewerId), eq(pokes.toId, targetId)),
        and(eq(pokes.fromId, targetId), eq(pokes.toId, viewerId)),
      ),
    )
  const sent = rows.some((r) => r.fromId === viewerId)
  const received = rows.some((r) => r.fromId === targetId)
  if (sent && received) return 'mutual'
  if (sent) return 'sent'
  if (received) return 'received'
  return 'none'
}

export async function poke(fromId: string, toId: string): Promise<{ status: PokeStatus; threadId: string | null }> {
  const [lo, hi] = orderedPair(fromId, toId)
  await db.transaction(async (tx) => {
    // Serialize pokes between the same pair, so two simultaneous pokes can't both miss each other
    // and leave a mutual poke without its chat.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`poke:${lo}:${hi}`}))`)
    const now = Date.now()
    const inserted = await tx
      .insert(pokes)
      .values({ fromId, toId, createdAt: now })
      .onConflictDoNothing()
      .returning({ fromId: pokes.fromId })
    if (inserted.length === 0) return

    const [reverse] = await tx
      .select({ fromId: pokes.fromId })
      .from(pokes)
      .where(and(eq(pokes.fromId, toId), eq(pokes.toId, fromId)))
      .limit(1)

    if (!reverse) {
      await tx
        .insert(notifications)
        .values({ id: newId('n'), userId: toId, fromUserId: fromId, type: 'poke', threadId: null, createdAt: now, read: false })
      return
    }

    let [thread] = await tx
      .select()
      .from(threads)
      .where(and(eq(threads.userA, lo), eq(threads.userB, hi)))
      .limit(1)
    if (!thread) {
      ;[thread] = await tx.insert(threads).values({ id: newId('t'), userA: lo, userB: hi, createdAt: now }).returning()
    }
    await tx.insert(notifications).values([
      { id: newId('n'), userId: toId, fromUserId: fromId, type: 'mutual', threadId: thread.id, createdAt: now, read: false },
      { id: newId('n'), userId: fromId, fromUserId: toId, type: 'mutual', threadId: thread.id, createdAt: now, read: false },
    ])
  })
  await Promise.all([awardProgressBadges(fromId), awardProgressBadges(toId)])
  return {
    status: await getPokeStatus(fromId, toId),
    threadId: (await findThread(fromId, toId))?.id ?? null,
  }
}

export async function block(blockerId: string, targetId: string) {
  const [lo, hi] = orderedPair(blockerId, targetId)
  await db.transaction(async (tx) => {
    await tx.insert(userBlocks).values({ blockerId, blockedId: targetId, createdAt: Date.now() }).onConflictDoNothing()
    await tx
      .delete(pokes)
      .where(
        or(
          and(eq(pokes.fromId, blockerId), eq(pokes.toId, targetId)),
          and(eq(pokes.fromId, targetId), eq(pokes.toId, blockerId)),
        ),
      )
    // Messages go with the thread (ON DELETE CASCADE).
    await tx.delete(threads).where(and(eq(threads.userA, lo), eq(threads.userB, hi)))
    await tx
      .delete(notifications)
      .where(
        or(
          and(eq(notifications.userId, blockerId), eq(notifications.fromUserId, targetId)),
          and(eq(notifications.userId, targetId), eq(notifications.fromUserId, blockerId)),
        ),
      )
  })
}

export async function unblock(blockerId: string, targetId: string) {
  await db
    .delete(userBlocks)
    .where(and(eq(userBlocks.blockerId, blockerId), eq(userBlocks.blockedId, targetId)))
}

export async function listBlockedUsers(userId: string): Promise<BlockedUser[]> {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: sites.displayName,
      avatar: sites.avatar,
      blockedAt: userBlocks.createdAt,
    })
    .from(userBlocks)
    .innerJoin(users, eq(users.id, userBlocks.blockedId))
    .innerJoin(sites, eq(sites.userId, users.id))
    .where(eq(userBlocks.blockerId, userId))
    .orderBy(desc(userBlocks.createdAt))
}

/* ------------------------------- directory ------------------------------- */

const DIRECTORY_LIMIT = 500

async function getDirectoryRelations(viewerId: string | null) {
  const hidden = new Set<string>()
  const sentTo = new Set<string>()
  const receivedFrom = new Set<string>()

  if (viewerId) {
    const [blockRows, pokeRows] = await Promise.all([
      db
        .select({ blockerId: userBlocks.blockerId, blockedId: userBlocks.blockedId })
        .from(userBlocks)
        .where(or(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, viewerId))),
      db
        .select({ fromId: pokes.fromId, toId: pokes.toId })
        .from(pokes)
        .where(or(eq(pokes.fromId, viewerId), eq(pokes.toId, viewerId))),
    ])
    for (const b of blockRows) hidden.add(b.blockerId === viewerId ? b.blockedId : b.blockerId)
    for (const p of pokeRows) (p.fromId === viewerId ? sentTo : receivedFrom).add(p.fromId === viewerId ? p.toId : p.fromId)
  }

  return { hidden, sentTo, receivedFrom }
}

function toSitePreview(
  site: typeof sites.$inferSelect,
  viewerId: string | null,
  sentTo: Set<string>,
  receivedFrom: Set<string>,
): SitePreview {
  let pokeStatus: PokeStatus = 'none'
  if (viewerId === site.userId) pokeStatus = 'self'
  else if (sentTo.has(site.userId) && receivedFrom.has(site.userId)) pokeStatus = 'mutual'
  else if (sentTo.has(site.userId)) pokeStatus = 'sent'
  else if (receivedFrom.has(site.userId)) pokeStatus = 'received'
  return {
    userId: site.userId,
    username: site.username,
    displayName: site.displayName,
    avatar: site.avatar,
    bioSnippet: site.bio.slice(0, 140),
    age: site.age,
    sexuality: site.sexuality,
    languages: site.languages ?? [],
    mbti: site.mbti ?? '',
    avatarShape: site.avatarShape ?? 'circle',
    fandoms: site.fandoms,
    tags: site.tags,
    theme: site.theme,
    searchText: isStandardSexuality(site.sexuality)
      ? site.searchText
      : buildSearchText({ ...rowToSite(site), sexuality: '' }),
    pokeStatus,
  }
}

export async function listPreviews(viewerId: string | null): Promise<SitePreview[]> {
  const { hidden, sentTo, receivedFrom } = await getDirectoryRelations(viewerId)
  const rows = await db
    .select({ site: sites })
    .from(sites)
    .innerJoin(users, eq(users.id, sites.userId))
    .where(and(eq(users.isDemo, false), isNull(users.suspendedAt)))
    .orderBy(desc(sites.updatedAt))
    .limit(DIRECTORY_LIMIT)

  return rows
    .filter(({ site }) => !hidden.has(site.userId))
    .map(({ site }) => toSitePreview(site, viewerId, sentTo, receivedFrom))
}

export async function listRecentPreviews(viewerId: string | null): Promise<SitePreview[]> {
  const { hidden, sentTo, receivedFrom } = await getDirectoryRelations(viewerId)
  const visibleUsers = viewerId
    ? and(
        eq(users.isDemo, false),
        isNull(users.suspendedAt),
        ne(users.id, viewerId),
        ...(hidden.size > 0 ? [notInArray(sites.userId, [...hidden])] : []),
      )
    : and(eq(users.isDemo, false), isNull(users.suspendedAt))
  const rows = await db
    .select({ site: sites })
    .from(sites)
    .innerJoin(users, eq(users.id, sites.userId))
    .where(visibleUsers)
    .orderBy(desc(users.createdAt))
    .limit(5)

  return rows.map(({ site }) => toSitePreview(site, viewerId, sentTo, receivedFrom))
}

/* ----------------------------- notifications ----------------------------- */

export async function listNotifications(userId: string): Promise<AppNotification[]> {
  return db
    .select({
      id: notifications.id,
      type: notifications.type,
      fromUsername: sites.username,
      fromDisplayName: sites.displayName,
      threadId: sql<string | null>`coalesce(
        ${notifications.threadId},
        (
          select ${threads.id}
          from ${threads}
          where (
            ${threads.userA} = ${userId}
            and ${threads.userB} = ${notifications.fromUserId}
          ) or (
            ${threads.userA} = ${notifications.fromUserId}
            and ${threads.userB} = ${userId}
          )
          limit 1
        )
      )`,
      pokedBack: sql<boolean>`exists (
        select 1
        from ${pokes}
        where ${pokes.fromId} = ${userId}
          and ${pokes.toId} = ${notifications.fromUserId}
      )`,
      badgeTitle: notifications.badgeTitle,
      createdAt: notifications.createdAt,
      read: notifications.read,
    })
    .from(notifications)
    .innerJoin(sites, eq(sites.userId, notifications.fromUserId))
    .innerJoin(users, eq(users.id, notifications.fromUserId))
    .where(and(eq(notifications.userId, userId), isNull(users.suspendedAt)))
    .orderBy(desc(notifications.createdAt))
    .limit(30)
}

export async function markNotificationsRead(userId: string) {
  await db.update(notifications).set({ read: true }).where(eq(notifications.userId, userId))
}

export async function deleteNotification(userId: string, notificationId: string): Promise<boolean> {
  const [deleted] = await db
    .delete(notifications)
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .returning({ id: notifications.id })
  return Boolean(deleted)
}

/* ---------------------------------- chat ---------------------------------- */

export async function listChats(userId: string): Promise<ChatSummary[]> {
  const rows = await db
    .select()
    .from(threads)
    .where(or(eq(threads.userA, userId), eq(threads.userB, userId)))
  if (rows.length === 0) return []

  const threadIds = rows.map((t) => t.id)
  const otherIds = rows.map((t) => (t.userA === userId ? t.userB : t.userA))
  const [lastRows, others] = await Promise.all([
    db
      .selectDistinctOn([messages.threadId], {
        threadId: messages.threadId,
        id: messages.id,
        senderId: messages.senderId,
        text: messages.text,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(inArray(messages.threadId, threadIds))
      .orderBy(messages.threadId, desc(messages.createdAt)),
    db
      .select(publicUserColumns)
      .from(users)
      .innerJoin(sites, eq(sites.userId, users.id))
      .where(and(inArray(users.id, otherIds), isNull(users.suspendedAt))),
  ])
  const lastByThread = new Map(lastRows.map((m) => [m.threadId, m]))
  const otherById = new Map(others.map((u) => [u.id, u]))

  const chats: ChatSummary[] = []
  for (const thread of rows) {
    const other = otherById.get(thread.userA === userId ? thread.userB : thread.userA)
    if (!other) continue
    const last = lastByThread.get(thread.id)
    chats.push({
      id: thread.id,
      other,
      lastMessageId: last?.id ?? null,
      lastMessageSenderId: last?.senderId ?? null,
      lastMessage: last?.text ?? null,
      lastAt: last?.createdAt ?? thread.createdAt,
    })
  }
  return chats.sort((a, b) => b.lastAt - a.lastAt)
}

export async function addMessage(threadId: string, senderId: string, text: string): Promise<ChatMessage> {
  const message = { id: newId('m'), threadId, senderId, text, createdAt: Date.now() }
  await db.insert(messages).values(message)
  return { id: message.id, senderId, text, createdAt: message.createdAt }
}

export async function messagesFor(threadId: string): Promise<ChatMessage[]> {
  const rows = await db
    .select({ id: messages.id, senderId: messages.senderId, text: messages.text, createdAt: messages.createdAt })
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(desc(messages.createdAt))
    .limit(200)
  return rows.reverse()
}
