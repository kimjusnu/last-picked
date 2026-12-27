import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import type { Database, Statement } from './api.ts'

/** The small part of Cloudflare D1's interface we use, on top of Node's built-in SQLite. For local runs and tests. */
export function openLocal(file = ':memory:'): Database {
  const db = new DatabaseSync(file)
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const make = (sql: string, args: SQLInputValue[] = []): Statement => ({
    bind: (...v) => make(sql, v as SQLInputValue[]),
    first: async <T,>() => (db.prepare(sql).get(...args) as T | undefined) ?? null,
    all: async <T,>() => ({ results: db.prepare(sql).all(...args) as T[] }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  })
  return {
    prepare: (sql) => make(sql),
    batch: async (list) => {
      db.exec('BEGIN')
      try { for (const s of list) await s.run(); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e }
    },
  }
}
