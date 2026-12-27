import { shareWeight } from '../shared/model.ts'
import { forecast, safeUses, usualMonth } from '../shared/promise.ts'
import { closeMonth, release } from './payout.ts'
import { CROWD, READY_PETS, SAMPLE_PETS } from './samples.ts'
import { bundle, familyAccount, insertPets, insertUses, newPet, Refused, type Database, type PetRow, type SandboxRow } from './store.ts'

const READY_BUDGET = 40
const HIGHEST_BUDGET = 1000
const BASKET = 6000

/** The demo brand covers dogs and cats in Selangor. The guarantee is the safe number. The brand's own limit can be higher. */
export const REGION = (() => {
  const parts = ([1, 2] as const).map((type) => {
    const f = forecast(bundle, usualMonth(bundle, type, 'Selangor'))
    const { homes, rate } = safeUses(f, 0, 0)
    return { homes, expected: f.mean * rate }
  })
  return { promise: parts.reduce((a, p) => a + p.homes, 0), expected: Math.round(parts.reduce((a, p) => a + p.expected, 0)) }
})()

const newToken = () => crypto.randomUUID().replaceAll('-', '')

/** `ready` starts with a brand on board, a month in progress and two adopted pets, so the first click already moves money. */
export async function createSandbox(db: Database, ready: boolean) {
  const id = crypto.randomUUID()
  const adopted = (name: string) => (ready && READY_PETS.includes(name) ? { status: 'adopted', confirmed: 1, token: newToken() } : {})
  const samples = SAMPLE_PETS.map((p) => newPet(p.name, p.rescuer, p.traits, adopted(p.name)))
  const crowd = ready ? CROWD.map((p) => newPet(p.name, p.rescuer, p.traits, { status: 'adopted', confirmed: 1, crowd: 1 })) : []
  await db.batch([
    db.prepare('INSERT INTO sandboxes (id, budget) VALUES (?, ?)').bind(id, ready ? READY_BUDGET : 0),
    insertPets(db, id, [...samples, ...crowd]),
    // The sample rescuers are known already. The one you add pets for is new.
    db.prepare('INSERT INTO checked (sandbox, rescuer) SELECT ?, value FROM json_each(?)').bind(id, JSON.stringify([...new Set(SAMPLE_PETS.map((p) => p.rescuer))])),
    insertUses(db, crowd.map((p) => ({ pet: p.id, month: 1, kind: 'first', buyer: familyAccount(p.id), spend: BASKET }))),
  ])
  return { id }
}

export async function markAdopted(db: Database, sandbox: SandboxRow, petId: string) {
  const done = await db.prepare("UPDATE pets SET status = 'adopted', token = ? WHERE id = ? AND sandbox = ? AND status = 'listed'").bind(newToken(), petId, sandbox.id).run()
  if (!done.meta.changes) throw new Refused('This pet is already marked as adopted', 409)
}

/** A returned pet starts again as a new listing with a fresh link. Its voucher opens the next month, so nobody can return and list a pet for discounts.
 * A new family may doubt a listing that was found right before. One that was found wrong keeps its low share. */
export async function relist(db: Database, sandbox: SandboxRow, petId: string) {
  const pet = await db.prepare("SELECT * FROM pets WHERE id = ? AND sandbox = ? AND status = 'returned'").bind(petId, sandbox.id).first<PetRow>()
  if (!pet) throw new Refused('Only a returned pet can be listed again', 409)
  if (pet.doubted === 1) throw new Refused(`A family said that ${pet.name} is not as listed. A person has to check that first`, 409)
  await db.batch([db.prepare("UPDATE pets SET status = 'relisted', token = NULL WHERE id = ?").bind(pet.id), insertPets(db, sandbox.id, [newPet(pet.name, pet.rescuer, JSON.parse(pet.traits) as Record<string, unknown>, { opens: sandbox.month + 1, weight: pet.weight, doubted: pet.doubted === 3 ? 3 : 0 })])])
}

export async function setBudget(db: Database, sandbox: SandboxRow, input: unknown) {
  const homes = Number(input)
  if (!Number.isInteger(homes) || homes < 1 || homes > HIGHEST_BUDGET) throw new Refused(`Choose a whole number from 1 to ${HIGHEST_BUDGET}`)
  await db.prepare('UPDATE sandboxes SET budget = ? WHERE id = ?').bind(homes, sandbox.id).run()
}

/** The demo clock. Thirty days pass, then fourteen days for the families to answer, then the month is paid out. */
export async function advance(db: Database, sandbox: SandboxRow) {
  if (sandbox.closing) return closeMonth(db, sandbox)
  const month = sandbox.month + 1
  const crowd = (await db.prepare('SELECT * FROM pets WHERE sandbox = ? AND crowd = 1 ORDER BY rowid').bind(sandbox.id).all<PetRow>()).results
  // The simulated families keep shopping. About one in ten skips a month and does not answer either.
  const shoppers = crowd.filter((_, i) => (i * 7 + sandbox.month) % 10 > 0)
  await db.batch([
    db.prepare('UPDATE sandboxes SET month = ?, closing = 1 WHERE id = ?').bind(month, sandbox.id),
    db.prepare('UPDATE pets SET seen = ? WHERE id IN (SELECT value FROM json_each(?))').bind(month, JSON.stringify(shoppers.map((p) => p.id))),
    insertUses(db, shoppers.map((p) => ({ pet: p.id, month, kind: 'monthly', buyer: familyAccount(p.id), spend: BASKET }))),
  ])
}

/** A person has looked at the rescuer, but not at a listing that is still in doubt. */
export async function markChecked(db: Database, sandbox: SandboxRow, rescuer: string) {
  const doubt = await db.prepare('SELECT name FROM pets WHERE sandbox = ? AND rescuer = ? AND doubted = 1').bind(sandbox.id, rescuer).first<{ name: string }>()
  if (doubt) throw new Refused(`First say if the listing of ${doubt.name} was right`, 409)
  await db.prepare('INSERT OR IGNORE INTO checked (sandbox, rescuer) VALUES (?, ?)').bind(sandbox.id, rescuer).run()
  await release(db, sandbox.id, rescuer)
}

/** A person has looked at a doubted listing. A right one gets its full share back. After a wrong one, the rescuer no longer counts as checked, and is paid nothing until a person checks them again. */
export async function judgeListing(db: Database, sandbox: SandboxRow, petId: string, right: unknown) {
  if (typeof right !== 'boolean') throw new Refused('Say if the listing was right')
  const pet = await db.prepare('SELECT * FROM pets WHERE id = ? AND sandbox = ? AND doubted = 1').bind(petId, sandbox.id).first<PetRow>()
  if (!pet) throw new Refused('Nobody doubts this listing', 409)
  await db.batch(right
    ? [db.prepare('UPDATE pets SET doubted = 2, weight = ? WHERE id = ?').bind(shareWeight(bundle, pet.chance), pet.id)]
    : [db.prepare('UPDATE pets SET doubted = 3 WHERE id = ?').bind(pet.id), db.prepare('DELETE FROM checked WHERE sandbox = ? AND rescuer = ?').bind(sandbox.id, pet.rescuer)])
  await release(db, sandbox.id, pet.rescuer)
}
