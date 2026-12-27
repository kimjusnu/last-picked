export type Plan = { adoptions: number; join: number; first: number; monthly: number; leave: number; insured: number; policy: number; visitors: number }
/** PetFinder.my reports 89,000 adoptions so far, spread evenly over 18 years. */
const ADOPTIONS = 89000 / 18
const COMMON = { adoptions: ADOPTIONS, policy: 50, visitors: 0 }
export const PLANS: Record<'Low' | 'Middle' | 'High', Plan> = {
  Low: { ...COMMON, join: 7, first: 10, monthly: 2, leave: 20, insured: 5 },
  Middle: { ...COMMON, join: 15, first: 15, monthly: 3, leave: 10, insured: 10 },
  High: { ...COMMON, join: 30, first: 20, monthly: 4, leave: 5, insured: 15 },
}
const OFF_FIRST = 10, OFF_MONTHLY = 3, BASKET = 60, RESCUERS = 0.75
const RINGGIT_PER_DOLLAR = 4, HOSTING = 5 * 12 * RINGGIT_PER_DOLLAR, QUESTION = 0.0564, EMAIL = (0.35 / 1000) * RINGGIT_PER_DOLLAR
const TRANSFER = 0.5, SMALLEST_TRANSFER = 10

/** Same sum as section 7 of the notebook. Amounts in ringgit, rates in percent. */
export function yearly(p: Plan) {
  const homes = (p.adoptions * p.join) / 100
  let later = 0
  for (let i = 1; i < 12; i++) later += (1 - p.leave / 100) ** i
  const food = p.first + p.monthly * later, policy = (p.insured / 100) * p.policy
  const raised = { families: homes * food, insurance: homes * policy, visitors: p.visitors * food }
  return { homes, food, policy, ...raised, raised: raised.families + raised.insurance + raised.visitors, brandCost: food + OFF_FIRST + OFF_MONTHLY * later, brandSales: BASKET * (1 + later) }
}

/** Whole ringgit for the page. Rounding each share alone can make them add up to one ringgit too many. */
export function inRinggit(amount: number) {
  const raised = Math.round(amount), rescuers = Math.round(amount * RESCUERS)
  return { raised, rescuers, petfinder: raised - rescuers }
}

/** One year for a group of families: what comes in, what goes out, and what is left for PetFinder.my. */
export function yearOf(perFamily: number, invited: number, joined: number) {
  const raised = joined * perFamily, rescuers = raised * RESCUERS
  const question = joined * QUESTION, emails = (invited + 12 * joined) * EMAIL, transfers = (rescuers / SMALLEST_TRANSFER) * TRANSFER
  return { raised, rescuers, hosting: HOSTING, question, emails, transfers, left: raised - rescuers - HOSTING - question - emails - transfers }
}
