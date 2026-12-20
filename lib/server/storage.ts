import 'server-only'
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from './db'
import { media, users } from './db/schema'

/**
 * File storage. With the R2_* variables set, bytes go to Cloudflare R2 and only
 * metadata lives in Postgres. Without them (local dev) bytes fall back to a
 * Postgres bytea column so everything still works with a single DATABASE_URL.
 */
function r2Config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null
  return { accountId: R2_ACCOUNT_ID, accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, bucket: R2_BUCKET }
}

let client: S3Client | undefined
function s3(cfg: NonNullable<ReturnType<typeof r2Config>>) {
  client ??= new S3Client({
    region: 'auto',
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
  })
  return client
}

export async function saveMedia(id: string, ownerId: string, type: string, bytes: Uint8Array) {
  const cfg = r2Config()
  const base = { id, ownerId, type, size: bytes.length, createdAt: Date.now() }
  if (cfg) {
    await s3(cfg).send(
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: id,
        Body: bytes,
        ContentType: type,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    )
    await db.insert(media).values({ ...base, storage: 'r2', data: null })
  } else {
    await db.insert(media).values({ ...base, storage: 'db', data: Buffer.from(bytes) })
  }
}

export class UserMediaDeletionError extends Error {}

export async function deleteUserMedia(ownerId: string): Promise<void> {
  const ownedMedia = await db
    .select({ id: media.id, storage: media.storage })
    .from(media)
    .where(eq(media.ownerId, ownerId))
  const objectIds = ownedMedia.filter((item) => item.storage === 'r2').map((item) => item.id)
  if (objectIds.length === 0) return

  const cfg = r2Config()
  if (!cfg) {
    throw new UserMediaDeletionError('Uploaded media storage is unavailable. Your account was not deleted; please try again later.')
  }

  for (let start = 0; start < objectIds.length; start += 1000) {
    try {
      const result = await s3(cfg).send(
        new DeleteObjectsCommand({
          Bucket: cfg.bucket,
          Delete: { Objects: objectIds.slice(start, start + 1000).map((Key) => ({ Key })) },
        }),
      )
      if (result.Errors?.length) throw new Error(`${result.Errors.length} media objects could not be deleted.`)
    } catch (error) {
      console.error('Could not remove all account media from R2.', error)
      throw new UserMediaDeletionError('Could not delete all uploaded files. Your account was not deleted; please try again later.')
    }
  }
}

export type MediaResult =
  | { kind: 'redirect'; url: string }
  | { kind: 'bytes'; type: string; body: Uint8Array }

export async function resolveMedia(id: string): Promise<MediaResult | null> {
  const [row] = await db
    .select({ type: media.type, storage: media.storage })
    .from(media)
    .innerJoin(users, eq(users.id, media.ownerId))
    .where(and(eq(media.id, id), isNull(users.suspendedAt)))
    .limit(1)
  if (!row) return null

  if (row.storage === 'r2') {
    // Preferred: let R2 serve the file directly (supports range requests and skips the function size limit).
    const publicBase = process.env.R2_PUBLIC_URL?.replace(/\/$/, '')
    if (publicBase) return { kind: 'redirect', url: `${publicBase}/${id}` }
    const cfg = r2Config()
    if (!cfg) return null
    const out = await s3(cfg).send(new GetObjectCommand({ Bucket: cfg.bucket, Key: id }))
    const body = await out.Body?.transformToByteArray()
    return body ? { kind: 'bytes', type: row.type, body } : null
  }

  const [full] = await db.select({ data: media.data }).from(media).where(eq(media.id, id)).limit(1)
  return full?.data ? { kind: 'bytes', type: row.type, body: new Uint8Array(full.data) } : null
}
