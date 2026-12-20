import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

export type Db = PostgresJsDatabase<typeof schema>

const globalForDb = globalThis as unknown as { __pokeMeDb?: Db }

function connect(): Db {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and add your Postgres connection string.')
  }
  const client = postgres(url, {
    // Serverless: one connection per instance; the pooled Neon URL fans these out.
    max: process.env.VERCEL ? 1 : 10,
    idle_timeout: 20,
    connect_timeout: 15,
    // Required for pgBouncer / Neon pooled connections.
    prepare: false,
  })
  return drizzle(client, { schema })
}

/** Lazy: importing this module (e.g. during `next build`) never opens a connection. */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = (globalForDb.__pokeMeDb ??= connect())
    const value = Reflect.get(real, prop)
    return typeof value === 'function' ? value.bind(real) : value
  },
})

export { schema }
