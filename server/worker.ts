import { handle, NEW_A_DAY, NEW_A_MINUTE, partsOf, VISITOR_A_DAY, type Database } from './api.ts'

type Env = { DB: Database; ASSETS: { fetch(req: Request): Promise<Response> } }
async function isFull(db: Database) {
  const n = await db.prepare("SELECT COUNT(*) AS day, SUM(created > datetime('now', '-1 minute')) AS minute FROM sandboxes WHERE created > datetime('now', '-1 day')").bind().first<{ day: number; minute: number | null }>()
  return !!n && ((n.minute ?? 0) >= NEW_A_MINUTE || n.day >= NEW_A_DAY)
}

/** One visitor cannot use up the demos of everyone. Only two bytes of a hash are kept. Many thousands of addresses share each value, so it points to nobody. */
async function isTooMany(db: Database, req: Request) {
  const ip = req.headers.get('cf-connecting-ip') ?? '', day = new Date().toISOString().slice(0, 10)
  const network = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day} ${network}`)))
  // At the limit nothing is written, so asking again and again costs no storage.
  const started = await db.prepare('INSERT INTO starts (day, visitor, n) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(day, hash[0] * 256 + hash[1], VISITOR_A_DAY).first()
  return !started
}

export default {
  async fetch(req: Request, env: Env) {
    const { pathname } = new URL(req.url)
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    if (partsOf(req.url)[0] === 'sandbox' && ((await isFull(env.DB)) || (await isTooMany(env.DB, req)))) {
      return Response.json({ error: 'Too many demos were started. Please try again later. The other pages still work' }, { status: 429 })
    }
    return handle(req, env.DB)
  },
}
