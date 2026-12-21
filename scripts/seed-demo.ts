/**
 * Development only: creates the demo accounts (password "demo1234") used by the
 * "Demo switch user" menu. Never run this against production.
 */
import { eq } from 'drizzle-orm'
import { db, schema } from '../lib/server/db'
import { hashPassword } from '../lib/server/password'
import { buildSearchText } from '../lib/site-utils'
import { DEMO_PASSWORD, SEED_SITES } from '../lib/server/seed'

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEMO_ACCOUNTS !== '1') {
    throw new Error('Refusing to seed demo accounts in production (set ENABLE_DEMO_ACCOUNTS=1 to override).')
  }
  const creds = hashPassword(DEMO_PASSWORD)
  let created = 0
  for (const [index, seedSite] of SEED_SITES.entries()) {
    const id = `demo_${seedSite.username}`
    const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, id)).limit(1)
    if (existing) continue
    const now = Date.now()
    const site = {
      ...seedSite,
      overlays: [],
      sexualityFlag: 'rainbow',
      customSexualityImage: '',
      showSexualityFlag: true,
      showPokeCount: true,
      commentsEnabled: false,
      otherLinks: [],
      displayBadges: ['beta-tester'],
      userId: id,
      updatedAt: now - index * 60_000,
    }
    await db.transaction(async (tx) => {
      await tx.insert(schema.users).values({ id, username: seedSite.username, ...creds, isDemo: true, createdAt: now - (SEED_SITES.length - index) * 60_000 })
      await tx.insert(schema.sites).values({ ...site, searchText: buildSearchText(site) })
      await tx.insert(schema.userBadges).values({ userId: id, badgeId: 'beta-tester', earnedAt: now })
    })
    created++
  }
  console.log(`Demo accounts created: ${created} (already present: ${SEED_SITES.length - created}).`)
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
