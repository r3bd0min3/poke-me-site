# Poke Me! — update notes

## Profile discovery
- Added spoken languages and MBTI to editable profiles.
- Added directory filters for language and MBTI; both are included in full-text search.
- Added circular / square profile-picture shape selection across profile and directory views.
- Removed seeded demo accounts from the public homepage directory.

## Free Edit Tab
- Added vertical block sizing (Auto / Short / Tall) alongside the existing width controls.
- Kept drag-and-drop ordering and keyboard/move controls.
- Removed bundled sticker preset choices; sticker blocks now start empty and accept user uploads.
- Added five music player appearances: Classic retro, Vinyl, Cassette, Minimal and Neon. They work with YouTube and uploaded MP3 audio.

## Accounts
- New usernames require 4–20 letters, numbers or underscores, with `reb` retained as the 3-character creator exception.

## Validation note
- Source syntax was checked with the TypeScript transpiler.
- A full Next.js build could not be run in this environment because dependencies were not installed and the package registry was unreachable.

## Persistent data (Postgres)
- Replaced the in-memory store with Postgres (Drizzle ORM + postgres-js). Profiles, pokes, blocks, chats, notifications, sessions and upload metadata now survive restarts and deploys.
- Sessions are stored in the database (hashed token, 30-day expiry); cookie is `SameSite=Lax` and `Secure` in production.
- Poking is transactional and serialized per pair, so simultaneous pokes always produce a mutual poke with exactly one chat. Blocking runs in a transaction.
- Uploads go to Cloudflare R2 when `R2_*` variables are set (Postgres fallback for local dev). `/api/media/:id` redirects to R2.
- Demo accounts are no longer created automatically; `pnpm db:seed-demo` creates them in development only, and the "Demo switch user" menu is hidden when none exist.
- Removed `ignoreBuildErrors`; `tsc` and `next build` pass.
- Sites carry a `schemaVersion` column in preparation for the free-form editor.
- Upload limits are now 4 MB for images and MP3s (Vercel function body limit).
- See DEPLOY.md for Vercel + Neon + R2 setup.
- Demo accounts can no longer sign in through the normal login form unless demo accounts are enabled (they share a public password).

## Safety, overlays, rate limits
- Age-gap warning: poking between users aged 13 and users 17+ (either direction) asks for confirmation (server returns 409 `age_gap`; client shows a dialog).
- Overlay images: free-floating PNG/JPG/GIF images positioned anywhere (move, resize, rotate, opacity, flip, in front of or behind the boxes), up to 12 per site. New `overlays` column on `sites`.
- Rate limits per action with different windows (Postgres-backed), 429 + Retry-After.
- Staggered, jittered, idle-aware polling; SWR retry with exponential backoff; focus revalidation throttled.
- Post-signup dialog requiring people to save their username and password (no recovery).
- Migration 0001 adds `rate_limits` and `sites.overlays`; applied automatically by `vercel-build`.
