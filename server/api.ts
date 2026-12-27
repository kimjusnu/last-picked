import { advance, createSandbox, judgeListing, markAdopted, markChecked, REGION, relist, setBudget } from './actions.ts'
import { familyAnswers, familyShops, linkView, visitorShops, visitorView } from './shop.ts'
import { insertPets, newPet, readState, Refused, type Database, type PetRow, type SandboxRow } from './store.ts'

export type { Database, Statement } from './store.ts'
const MAX_PETS = 60
const MAX_BODY = 4000
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } })

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Refused('That is too much text', 413)
  if (!text) return {}
  try {
    const body: unknown = JSON.parse(text)
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>
  } catch { /* handled below */ }
  throw new Refused('Could not read that request')
}

async function linkRoute(db: Database, req: Request, token: string, action?: string) {
  const pet = await db.prepare('SELECT * FROM pets WHERE token = ?').bind(token).first<PetRow>()
  if (!pet) throw new Refused('This link does not work', 404)
  if (req.method === 'POST') {
    const body = await readBody(req)
    const sandbox = (await db.prepare('SELECT * FROM sandboxes WHERE id = ?').bind(pet.sandbox).first<SandboxRow>())!
    if (action === 'confirm') await db.prepare('UPDATE pets SET confirmed = 1 WHERE id = ?').bind(pet.id).run()
    else if (action === 'use') await familyShops(db, pet, sandbox, body.spend, body.payer)
    else if (action === 'home') await familyAnswers(db, pet, sandbox, body)
    else throw new Refused('Not found', 404)
  }
  return linkView(db, pet.id)
}

async function addPet(db: Database, sandbox: SandboxRow, body: Record<string, unknown>) {
  const name = String(body.name ?? '').trim().slice(0, 24)
  if (!name) throw new Refused('Give the pet a name')
  const n = await db.prepare('SELECT COUNT(*) AS n FROM pets WHERE sandbox = ? AND crowd = 0').bind(sandbox.id).first<{ n: number }>()
  if ((n?.n ?? 0) >= MAX_PETS) throw new Refused('This demo is full. Start a new one')
  await insertPets(db, sandbox.id, [newPet(name, 'Test rescuer', body)]).run()
}

/** These keep the demo inside the free plan. The first two are for everyone together. */
export const NEW_A_MINUTE = 30
export const NEW_A_DAY = 250
export const VISITOR_A_DAY = 20
export const LAST_MONTH = 24
/** Splits a path the same way for routing and for counting new demos. */
export const partsOf = (url: string) => new URL(url).pathname.split('/').filter(Boolean).slice(1)

async function route(req: Request, db: Database): Promise<Response> {
  const [area, id, action] = partsOf(req.url)
  const posting = req.method === 'POST'
  if (area === 'sandbox' && posting) return json(await createSandbox(db, (await readBody(req)).ready === true), 201)
  if (area === 'link' && id) return json(await linkRoute(db, req, id, action))
  const read = () => db.prepare('SELECT * FROM sandboxes WHERE id = ?').bind(req.headers.get('x-sandbox') ?? '').first<SandboxRow>()
  const sandbox = await read()
  if (!sandbox) throw new Refused('Start a new demo', 401)
  if (posting) {
    const body = await readBody(req)
    if (area === 'pets' && action === 'adopted') await markAdopted(db, sandbox, id)
    else if (area === 'pets' && action === 'relist') await relist(db, sandbox, id)
    else if (area === 'pets' && action === 'judged') await judgeListing(db, sandbox, id, body.right)
    else if (area === 'pets' && !id) await addPet(db, sandbox, body)
    else if (area === 'budget') await setBudget(db, sandbox, body.homes)
    else if (area === 'checked') await markChecked(db, sandbox, String(body.rescuer ?? ''))
    else if (area === 'visitor') await visitorShops(db, sandbox, body.pet, body.spend, body.payer)
    else if (area === 'advance') {
      if (sandbox.month >= LAST_MONTH && !sandbox.closing) throw new Refused('This demo ends after two years. Start over to play again', 409)
      await advance(db, sandbox)
    }
    else throw new Refused('Not found', 404)
  } else if (area !== 'state') throw new Refused('Not found', 404)
  const now = (await read())!
  const [state, visitor] = await Promise.all([readState(db, now), visitorView(db, now)])
  return json({ ...state, visitor, region: REGION })
}

export async function handle(req: Request, db: Database): Promise<Response> {
  try { return await route(req, db) } catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, e.status)
    console.error('api', e)
    return json({ error: 'Something went wrong. Please try again' }, 500)
  }
}
