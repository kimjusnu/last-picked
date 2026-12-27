// Money rules, kept free of storage so they can be tested on their own. All amounts are in sen (RM0.01).
export type Kind = 'first' | 'monthly'
/** What the brand pays into the pool, what it takes off the family's bill, and the smallest purchase that counts. */
export const VOUCHERS: Record<Kind, { fee: number; off: number; from: number }> = {
  first: { fee: 1500, off: 1000, from: 6000 },
  monthly: { fee: 300, off: 300, from: 3000 },
}
export const RESCUER_PART = 0.75
/** Above this in total, the rest waits until a person has checked the rescuer once. The money stays theirs. */
export const CHECK_ABOVE = 10000
/** A first voucher that no family confirms for this many months lapses. The brand is never billed for it. */
export const WAIT_MONTHS = 3
export const SMALLEST_TRANSFER = 1000

/** The shop signs its customers in, so it knows the account. We ask: is it the rescuer's, has it shopped before, and did it use this voucher first? */
export function refusal(kind: Kind, account: { isRescuer: boolean; shoppedBefore: boolean; isOwner: boolean }, rescuer: string): string | null {
  if (account.isRescuer) return `This account belongs to the rescuer, ${rescuer}. Rescuers cannot use vouchers for their own pets`
  if (account.shoppedBefore && kind === 'first') return 'This account has shopped here before. The first voucher is for new customers only'
  if (!account.isOwner) return 'This voucher belongs to the account that used it first'
  return null
}

export type Use = { id: string; fee: number; weight: number }

/** Splits a pool by weight. Rescuers receive their part of what was collected. */
export function settle(uses: Use[]): Map<string, number> {
  const fund = Math.floor(uses.reduce((a, u) => a + u.fee, 0) * RESCUER_PART)
  const points = uses.reduce((a, u) => a + u.fee * u.weight, 0)
  return new Map(uses.map((u) => [u.id, points > 0 ? Math.floor((fund * u.fee * u.weight) / points) : 0]))
}

/** About what every open use will bring, if all families confirm. Uses the same function that pays. */
export function preview(open: (Use & { month: number })[], lastMonth: number): Map<string, number> {
  const pools = [open.filter((u) => u.month <= lastMonth), open.filter((u) => u.month > lastMonth)]
  return new Map(pools.flatMap((pool) => [...settle(pool)]))
}

/** What a use brings when the pool holds an average mix of pets. */
export const typicalShare = (fee: number, weight: number) => Math.round(fee * RESCUER_PART * weight)
