import { CHECK_ABOVE, settle, WAIT_MONTHS } from '../shared/rules.ts'
import { fixUses, isConfirmed, usesWith, type Database, type SandboxRow, type Status } from './store.ts'

/** Holds the money for a person's check above the limit. While a listing is in doubt, or after a wrong one, it holds any amount. */
async function payer(db: Database, sandbox: string) {
  const [paid, doubts, checked] = await Promise.all([usesWith(db, sandbox, 'paid'), db.prepare('SELECT DISTINCT rescuer FROM pets WHERE sandbox = ?1 AND (doubted = 1 OR (doubted = 3 AND rescuer NOT IN (SELECT rescuer FROM checked WHERE sandbox = ?1)))').bind(sandbox).all<{ rescuer: string }>(), db.prepare('SELECT rescuer FROM checked WHERE sandbox = ?').bind(sandbox).all<{ rescuer: string }>()])
  const doubted = new Set(doubts.results.map((d) => d.rescuer)), known = new Set(checked.results.map((c) => c.rescuer)), totals = new Map<string, number>()
  for (const u of paid) totals.set(u.rescuer, (totals.get(u.rescuer) ?? 0) + (u.share ?? 0))
  return (rescuer: string, share: number): Status => {
    const total = (totals.get(rescuer) ?? 0) + share
    if (doubted.has(rescuer) || (total > CHECK_ABOVE && !known.has(rescuer))) return 'held'
    totals.set(rescuer, total)
    return 'paid'
  }
}

/**
 * Fourteen days after a month ends, its pool is split once and the amounts never change again.
 * Only confirmed vouchers are in it, and only those are billed, so rescuers cannot be paid more than was collected.
 * The others stay open for a later pool, and lapse in the end. A doubted voucher waits for the finding, because its amount could not be changed afterwards.
 */
export async function closeMonth(db: Database, sandbox: SandboxRow) {
  const due = (await usesWith(db, sandbox.id, 'pending')).filter((u) => u.month < sandbox.month)
  const ready = due.filter((u) => isConfirmed(u) && u.doubted !== 1), late = due.filter((u) => !isConfirmed(u) && sandbox.month - u.month > WAIT_MONTHS)
  const shares = settle(ready), pay = await payer(db, sandbox.id)
  const fixed = ready.map((u) => { const share = shares.get(u.id) ?? 0; return { id: u.id, share, status: pay(u.rescuer, share) } })
  await db.batch([
    db.prepare('UPDATE sandboxes SET closing = 0 WHERE id = ?').bind(sandbox.id),
    fixUses(db, [...fixed, ...late.map((u) => ({ id: u.id, share: 0, status: 'lapsed' as Status }))]),
  ])
}

/** Pays what no longer has to wait after a person has looked at a listing or at the rescuer. */
export async function release(db: Database, sandbox: string, rescuer: string) {
  const [held, pay] = await Promise.all([usesWith(db, sandbox, 'held'), payer(db, sandbox)])
  const free = held.filter((u) => u.rescuer === rescuer).map((u) => ({ id: u.id, share: u.share ?? 0 })).filter((u) => pay(rescuer, u.share) === 'paid')
  await fixUses(db, free.map((u) => ({ ...u, status: 'paid' as Status }))).run()
}
