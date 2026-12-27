import { shareWeight } from '../shared/model.ts'
import { preview, refusal, VOUCHERS, type Kind } from '../shared/rules.ts'
import { bundle, familyAccount, firstUses, insertUses, poolMonth, Refused, showUse, usesWith, visitorAccount, type Database, type PetRow, type SandboxRow, type UseRow } from './store.ts'

const HIGHEST_SPEND = 500000
const PICKS = 3

/** Stands in for the shop's sign-in. A real shop would know which account is paying. */
async function accountOf(db: Database, pet: PetRow, self: string, payer: unknown) {
  if (payer === 'rescuer') return `rescuer:${pet.rescuer}`
  if (payer === 'self') return self
  if (payer !== 'customer') throw new Refused('Say which shop account this is')
  const other = await db.prepare('SELECT buyer FROM uses JOIN pets ON pets.id = uses.pet WHERE pets.sandbox = ? AND buyer <> ? LIMIT 1').bind(pet.sandbox, self).first<{ buyer: string }>()
  return other?.buyer ?? 'customer:before'
}
const usesOf = async (db: Database, buyer: string) => (await db.prepare('SELECT uses.*, pets.seen, pets.doubted FROM uses JOIN pets ON pets.id = uses.pet WHERE buyer = ? ORDER BY uses.rowid').bind(buyer).all<UseRow & { seen: number; doubted: number }>()).results

/** One purchase with a voucher. `self` is the account that received the voucher. */
async function buy(db: Database, sandbox: SandboxRow, pet: PetRow, self: string, spendInput: unknown, payer: unknown) {
  const buyer = await accountOf(db, pet, self, payer)
  const kind: Kind = (await usesOf(db, self)).length ? 'monthly' : 'first'
  const shoppedBefore = buyer !== self && (buyer.startsWith('customer:') || (await usesOf(db, buyer)).length > 0)
  const why = refusal(kind, { isRescuer: buyer === `rescuer:${pet.rescuer}`, shoppedBefore, isOwner: kind === 'first' || buyer === self }, pet.rescuer)
  if (why) throw new Refused(why, 409)
  const spend = Math.round(Number(spendInput) * 100)
  if (!Number.isFinite(spend) || spend < VOUCHERS[kind].from || spend > HIGHEST_SPEND) throw new Refused(`This voucher needs a purchase of at least RM${VOUCHERS[kind].from / 100}`)
  if (kind === 'first' && (await firstUses(db, sandbox)) >= sandbox.budget) throw new Refused('All places for this month are taken', 409)
  try { await insertUses(db, [{ pet: pet.id, month: sandbox.month, kind, buyer, spend }]).run() } catch { throw new Refused('This voucher was already used this month', 409) }
}

/** From 30 days after the first purchase until the family answers. It stays open even if that voucher has lapsed. */
const isAsking = (pet: PetRow, sandbox: SandboxRow, [first]: UseRow[]) => pet.status === 'adopted' && !!first && first.month < sandbox.month && pet.seen <= first.month

export async function familyShops(db: Database, pet: PetRow, sandbox: SandboxRow, spend: unknown, payer: unknown) {
  if (!pet.confirmed) throw new Refused('Confirm the adoption first', 409)
  if (pet.status !== 'adopted') throw new Refused('This voucher ended when the pet was returned', 409)
  if (pet.opens > sandbox.month) throw new Refused(`${pet.name} came back this month. A new voucher opens next month`, 409)
  if (isAsking(pet, sandbox, await usesOf(db, familyAccount(pet.id)))) throw new Refused(`First tell us if ${pet.name} is still home, and as listed`, 409)
  await buy(db, sandbox, pet, familyAccount(pet.id), spend, payer)
}

/** No family confirms a pet that is still waiting, so visitors only see rescuers whom a person has checked. */
const checkedRescuers = async (db: Database, sandbox: string) =>
  (await db.prepare('SELECT rescuer FROM checked WHERE sandbox = ?1 AND rescuer NOT IN (SELECT rescuer FROM pets WHERE sandbox = ?1 AND doubted = 1)').bind(sandbox).all<{ rescuer: string }>()).results.map((r) => r.rescuer)

/** Someone who cannot adopt shops for a pet that is still waiting. */
export async function visitorShops(db: Database, sandbox: SandboxRow, petId: unknown, spend: unknown, payer: unknown) {
  const pet = await db.prepare("SELECT * FROM pets WHERE id = ? AND sandbox = ? AND status = 'listed'").bind(String(petId), sandbox.id).first<PetRow>()
  if (!pet) throw new Refused('This pet is no longer waiting. Please pick another one', 409)
  if (!(await checkedRescuers(db, sandbox.id)).includes(pet.rescuer)) throw new Refused(`Nobody has checked ${pet.rescuer} yet. Please pick another pet`, 409)
  await buy(db, sandbox, pet, visitorAccount(sandbox.id), spend, payer)
}

/** Only the account that uses the voucher can answer. The rescuer also has the link, and would gain from a yes. */
export async function familyAnswers(db: Database, pet: PetRow, sandbox: SandboxRow, body: Record<string, unknown>) {
  if (typeof body.home !== 'boolean') throw new Refused('Answer yes or no')
  if ((await accountOf(db, pet, familyAccount(pet.id), body.payer)) !== familyAccount(pet.id)) throw new Refused(`Only the family's own shop account can answer${body.payer === 'rescuer' ? `. This one belongs to the rescuer, ${pet.rescuer}` : ''}`, 409)
  return body.home ? sayHome(db, pet, sandbox, body.asListed !== false) : sayReturned(db, pet)
}

/** A yes from before the 30 days are over does not count.
 * If the pet is not as listed, it counts as the easiest kind of pet, and the rescuer is paid nothing more until a person has looked at the listing.
 * What that person found stands, so the same family cannot stop the rescuer's money again. */
async function sayHome(db: Database, pet: PetRow, sandbox: SandboxRow, asListed: boolean) {
  if (pet.status !== 'adopted') throw new Refused('This pet was already marked as returned', 409)
  const doubt = !asListed && pet.doubted === 0
  await db.prepare('UPDATE pets SET seen = ?, weight = MIN(weight, ?), doubted = MAX(doubted, ?) WHERE id = ?').bind(sandbox.month, doubt ? shareWeight(bundle, 1) : pet.weight, doubt ? 1 : 0, pet.id).run()
}
/** Open vouchers of this family are cancelled and never billed. What visitors added for the pet stays with its rescuer. */
async function sayReturned(db: Database, pet: PetRow) {
  if (pet.status !== 'adopted') throw new Refused('This pet was already marked as returned', 409)
  await db.batch([
    db.prepare("UPDATE pets SET status = 'returned' WHERE id = ?").bind(pet.id),
    db.prepare("UPDATE uses SET status = 'cancelled' WHERE buyer = ? AND status = 'pending'").bind(familyAccount(pet.id)),
  ])
}

/** The voucher an account can use next, what it would bring, and what it brought so far. */
async function voucherView(db: Database, sandbox: SandboxRow, buyer: string, weight: number) {
  const [uses, open, taken] = await Promise.all([usesOf(db, buyer), usesWith(db, sandbox.id, 'pending'), firstUses(db, sandbox)])
  const kind: Kind = uses.length ? 'monthly' : 'first', last = poolMonth(sandbox)
  const withNext = preview([...open, { id: 'next', fee: VOUCHERS[kind].fee, weight, month: sandbox.month }], last)
  const expected = preview(open, last)
  return { month: sandbox.month, kind, next: withNext.get('next') ?? 0, places: kind === 'monthly' || taken < sandbox.budget, uses: uses.map((u) => showUse(u, expected, sandbox)) }
}

/** Everything the family's page needs, and nothing about other pets. */
export async function linkView(db: Database, petId: string) {
  const pet = (await db.prepare('SELECT * FROM pets WHERE id = ?').bind(petId).first<PetRow>())!
  const sandbox = (await db.prepare('SELECT * FROM sandboxes WHERE id = ?').bind(pet.sandbox).first<SandboxRow>())!
  const [voucher, uses] = await Promise.all([voucherView(db, sandbox, familyAccount(pet.id), pet.weight), usesOf(db, familyAccount(pet.id))])
  return {
    ...voucher, name: pet.name, rescuer: pet.rescuer, traits: JSON.parse(pet.traits) as Record<string, number>, cameBack: pet.opens > sandbox.month,
    confirmed: !!pet.confirmed, returned: pet.status === 'returned', capped: pet.weight < shareWeight(bundle, pet.chance) - 1e-9, doubt: pet.doubted,
    asking: isAsking(pet, sandbox, uses),
  }
}

/** The model picks which waiting pets a visitor sees first: the ones least likely to find a home, one for each rescuer. */
export async function visitorView(db: Database, sandbox: SandboxRow) {
  const checked = await checkedRescuers(db, sandbox.id)
  const picks = await db.prepare("SELECT id, MIN(chance) AS chance FROM pets WHERE sandbox = ? AND status = 'listed' AND rescuer IN (SELECT value FROM json_each(?)) GROUP BY rescuer ORDER BY chance LIMIT ?").bind(sandbox.id, JSON.stringify(checked), PICKS).all<{ id: string }>()
  return { ...(await voucherView(db, sandbox, visitorAccount(sandbox.id), 1)), picks: picks.results.map((p) => p.id), checked }
}
