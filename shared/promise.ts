// Turns a region's month into the number of new customers a brand can be guaranteed. Same formula as app_forecast in the notebook.
import type { Bundle } from './model.ts'

export type State = 'Selangor' | 'Kuala Lumpur' | 'Other states'
export type Region = { type: 1 | 2; state: State; waiting: number; arrivals: number; week: number; usualArrivals: number; young: number }
export type Forecast = { mean: number; low: number; high: number; safeMean: number; safeSd: number; unusual: boolean }
const SAFE_Z = 1.2816, WIDE_Z = 1.645
const AGES = [5, 15, 25, 35, 45, 55, 65, 75, 85], NEW_AGES = [2.5, 7.5, 12.5, 17.5, 22.5, 27.5]

export const unitOf = (r: Pick<Region, 'type' | 'state'>) => `${r.type === 1 ? 'Dogs' : 'Cats'}, ${r.state}`

/** Chance of being adopted before `day`, in a straight line inside each window. */
export function chanceBefore(b: Bundle, p: number[], day: number): number {
  let total = 0
  for (let i = 0; i < 3; i++) {
    const [a, z] = [b.windows[i], b.windows[i + 1]]
    if (day < z) return total + (p[i] * Math.max(day - a, 0)) / (z - a)
    total += p[i]
  }
  return total
}

/** Homes from pets already waiting, the noise in that number, and the chance that a pet listed next month is adopted in it. */
function parts(b: Bundle, r: Region) {
  const { young_odds, grown_odds } = b.units[unitOf(r)]
  let stock = 0, noise = 0, fresh = 0
  for (const { part, p } of [{ part: r.young, p: young_odds }, { part: 1 - r.young, p: grown_odds }]) {
    const left = AGES.reduce((a, day) => a + 1 - chanceBefore(b, p, day), 0)
    for (const day of AGES) {
      const now = chanceBefore(b, p, day)
      const n = (r.waiting * part * (1 - now)) / left
      const c = Math.min((chanceBefore(b, p, day + 30) - now) / Math.max(1 - now, 1e-6), 1)
      stock += n * c; noise += n * c * (1 - c)
    }
    for (const day of NEW_AGES) fresh += (part * chanceBefore(b, p, day)) / 6
  }
  return { stock, noise, fresh }
}

export function forecast(b: Bundle, r: Region): Forecast {
  const { litter, ties } = b.units[unitOf(r)]
  const { stock, noise, fresh } = parts(b, r)
  const usual = r.usualArrivals, pace = (r.week * 30) / 7
  const mean = (a: number) => stock + a * fresh
  // Pets of one rescuer share luck, and litters arrive together. Both widen the range.
  const sd = (a: number) => Math.sqrt(noise * (1 + b.shared_luck * ties) + a * fresh * litter + ((a * fresh) ** 2 * litter) / Math.max(r.arrivals, 1))
  const jump = (a: number, days: number) => Math.abs(a - usual) > 2 * Math.sqrt((usual * litter * 30) / days)
  const unusual = jump(r.arrivals, 30) || jump(pace, 7)
  // In an unusual month the range covers both stories: the wave stops today, or it goes on.
  const few = unusual ? Math.min(r.arrivals, usual, pace) : r.arrivals, many = unusual ? Math.max(r.arrivals, usual, pace) : r.arrivals
  const careful = unusual ? few : Math.min(r.arrivals, usual)
  return { mean: mean(r.arrivals), low: Math.max(mean(few) - WIDE_Z * sd(few), 0), high: mean(many) + WIDE_Z * sd(many), safeMean: mean(careful), safeSd: sd(careful), unusual }
}

/** Families that will use the voucher: adoptions times a use rate learned from past months. Starts from Beta(3, 17), about 15%. An unusual month gets a wider margin. */
export function safeUses(f: Forecast, pastHomes: number, pastUses: number) {
  const a = 3 + pastUses, z = 17 + Math.max(pastHomes - pastUses, 0), rate = a / (a + z), m = f.safeMean
  // An unusual month widens the margin for adoptions only. It says nothing about how many families use a voucher.
  const adoptions = (f.unusual ? WIDE_Z : SAFE_Z) * rate * f.safeSd
  const use = SAFE_Z * Math.sqrt(m * rate * (1 - rate) + (m ** 2 * rate * (1 - rate)) / (a + z + 1))
  return { rate, homes: Math.max(Math.floor(m * rate - Math.hypot(adoptions, use)), 0) }
}

/** An ordinary month in this region, as simulated in the notebook. */
export function usualMonth(b: Bundle, type: 1 | 2, state: State): Region {
  const u = b.units[unitOf({ type, state })]
  const arrivals = Math.round(u.arrivals)
  return { type, state, waiting: Math.round(u.waiting), arrivals, week: Math.round((arrivals * 7) / 30), usualArrivals: arrivals, young: Math.round(u.young * 100) / 100 }
}
