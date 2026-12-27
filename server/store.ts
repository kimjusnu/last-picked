import bundleJson from '../shared/model.json' with { type: 'json' }
import { chanceOfHome, shareWeight, type Bundle } from '../shared/model.ts'
import { petFromInput } from '../shared/pets.ts'
import { preview, VOUCHERS, type Kind } from '../shared/rules.ts'

export interface Statement { bind(...v: unknown[]): Statement; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> }
export interface Database { prepare(sql: string): Statement; batch(s: Statement[]): Promise<unknown> }

/**
 * pending: not paid out yet. paid: sent to the rescuer. held: a person checks the rescuer first.
 * cancelled: the pet went back before the family confirmed. lapsed: nobody confirmed in time. The brand is billed for neither.
 */
export type Status = 'pending' | 'held' | 'paid' | 'cancelled' | 'lapsed'
/** `doubted`: 0 never, 1 a family says the pet is not as listed, 2 a person found the listing right, 3 a person found it wrong. */
export type PetRow = { id: string; sandbox: string; name: string; rescuer: string; traits: string; chance: number; weight: number; status: string; token: string | null; confirmed: number; seen: number; doubted: number; opens: number; crowd: number }
export type UseRow = { id: string; pet: string; month: number; kind: Kind; buyer: string; spend: number; fee: number; off: number; status: Status; share: number | null }
export type SandboxRow = { id: string; month: number; closing: number; budget: number }
export type OpenUse = UseRow & { weight: number; rescuer: string; seen: number; doubted: number }

export const bundle = bundleJson as unknown as Bundle
export class Refused extends Error { status: number; constructor(message: string, status = 400) { super(message); this.status = status } }

export type NewPet = Pick<PetRow, 'id' | 'name' | 'rescuer' | 'traits' | 'chance' | 'weight' | 'status' | 'token' | 'confirmed' | 'doubted' | 'opens' | 'crowd'>
export function newPet(name: string, rescuer: string, input: Record<string, unknown>, more: Partial<NewPet> = {}): NewPet {
  let pet
  try { pet = petFromInput(input) } catch (e) { throw new Refused((e as Error).message) }
  const chance = chanceOfHome(bundle, pet)
  return { id: crypto.randomUUID(), name, rescuer, traits: JSON.stringify(pet), chance, weight: shareWeight(bundle, chance), status: 'listed', token: null, confirmed: 0, doubted: 0, opens: 1, crowd: 0, ...more }
}
export const insertPets = (db: Database, sandbox: string, pets: NewPet[]) =>
  db.prepare("INSERT INTO pets (id, sandbox, name, rescuer, traits, chance, weight, status, token, confirmed, doubted, opens, crowd) SELECT value->>'id', ?, value->>'name', value->>'rescuer', value->>'traits', value->>'chance', value->>'weight', value->>'status', value->>'token', value->>'confirmed', value->>'doubted', value->>'opens', value->>'crowd' FROM json_each(?)").bind(sandbox, JSON.stringify(pets))

export type NewUse = { pet: string; month: number; kind: Kind; buyer: string; spend: number }
export const insertUses = (db: Database, uses: NewUse[]) =>
  db.prepare("INSERT INTO uses (id, pet, month, kind, buyer, spend, fee, off, status) SELECT value->>'id', value->>'pet', value->>'month', value->>'kind', value->>'buyer', value->>'spend', value->>'fee', value->>'off', 'pending' FROM json_each(?)")
    .bind(JSON.stringify(uses.map((u) => ({ ...u, id: crypto.randomUUID(), fee: VOUCHERS[u.kind].fee, off: VOUCHERS[u.kind].off }))))
export const fixUses = (db: Database, uses: { id: string; status: Status; share: number }[]) =>
  db.prepare("UPDATE uses SET status = x.status, share = x.share FROM (SELECT value->>'id' AS id, value->>'status' AS status, value->>'share' AS share FROM json_each(?)) AS x WHERE uses.id = x.id").bind(JSON.stringify(uses))

export const familyAccount = (pet: string) => `family:${pet}`
export const visitorAccount = (sandbox: string) => `visitor:${sandbox}`
export const isVisitor = (buyer: string) => buyer.startsWith('visitor:')
/** A family's first voucher needs its word from after the 30 days. Its later vouchers open only after that word. A visitor has nothing to confirm. */
export const isConfirmed = (u: UseRow & { seen: number }) => isVisitor(u.buyer) || u.kind === 'monthly' || u.seen > u.month
/** The month whose pool is split next. While a month is closing, that is the one before the current month. */
export const poolMonth = (s: SandboxRow) => (s.closing ? s.month - 1 : s.month)

// A visitor's voucher counts as an average pet, because the choice of pet already favours the hard cases.
const OPEN = "SELECT uses.*, CASE WHEN uses.buyer LIKE 'visitor:%' THEN 1 ELSE pets.weight END AS weight, pets.rescuer, pets.seen, pets.doubted FROM uses JOIN pets ON pets.id = uses.pet WHERE pets.sandbox = ? AND uses.status = ? ORDER BY uses.rowid"
export const usesWith = async (db: Database, sandbox: string, status: Status) => (await db.prepare(OPEN).bind(sandbox, status).all<OpenUse>()).results
/** Counts returned pets too, because the brand has already given that discount. */
export const firstUses = async (db: Database, sandbox: SandboxRow) =>
  (await db.prepare("SELECT COUNT(*) AS n FROM uses JOIN pets ON pets.id = uses.pet WHERE pets.sandbox = ? AND uses.month = ? AND uses.kind = 'first'").bind(sandbox.id, sandbox.month).first<{ n: number }>())?.n ?? 0

/** What a page may show about a use: no account name, an expected share while it is open, "waiting" once only the family's answer is missing, and "doubted" until a person has looked at the listing. */
export function showUse<T extends UseRow & { seen: number; doubted: number }>({ buyer, seen, doubted, status, share, ...u }: T, expected: Map<string, number>, sandbox: SandboxRow) {
  const over = status === 'pending' && u.month < sandbox.month, answered = isConfirmed({ ...u, buyer, seen, status, share })
  return { ...u, visitor: isVisitor(buyer), status: over && !answered ? ('waiting' as const) : over && doubted === 1 ? ('doubted' as const) : status, share: share ?? expected.get(u.id) ?? 0 }
}

export async function readState(db: Database, sandbox: SandboxRow) {
  const [pets, uses, open] = await Promise.all([
    db.prepare("SELECT * FROM pets WHERE sandbox = ? AND status <> 'relisted' ORDER BY rowid DESC").bind(sandbox.id).all<PetRow>(),
    db.prepare('SELECT uses.*, pets.rescuer, pets.seen, pets.doubted FROM uses JOIN pets ON pets.id = uses.pet WHERE pets.sandbox = ? ORDER BY uses.rowid DESC').bind(sandbox.id).all<UseRow & { rescuer: string; seen: number; doubted: number }>(),
    usesWith(db, sandbox.id, 'pending'),
  ])
  const expected = preview(open, poolMonth(sandbox))
  return {
    month: sandbox.month, closing: !!sandbox.closing, budget: sandbox.budget,
    pets: pets.results.map(({ sandbox: _, traits, ...p }) => ({ ...p, traits: JSON.parse(traits) as Record<string, number> })),
    uses: uses.results.map((u) => showUse(u, expected, sandbox)),
  }
}
