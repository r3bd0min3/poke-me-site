import 'server-only'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { eq } from 'drizzle-orm'
import { db } from './db'
import { media } from './db/schema'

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

export type MediaResult =
  | { kind: 'redirect'; url: string }
  | { kind: 'bytes'; type: string; body: Uint8Array }

export async function resolveMedia(id: string): Promise<MediaResult | null> {
  const [row] = await db
    .select({ type: media.type, storage: media.storage })
    .from(media)
    .where(eq(media.id, id))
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
