// Runs the logistic regression exported by the Kaggle notebook. No server or library needed.
type Species = { base: number; steps: Record<string, Record<string, number>> }
export type Unit = { broken: number; lots: number; waiting: number; arrivals: number; young: number; litter: number; ties: number; young_odds: number[]; grown_odds: number[] }
export type MonthCase = { unit: string; waiting: number; arrivals: number; week: number; usual: number; young: number; homes: number; uses: number; mean: number; low: number; high: number; unusual: boolean; safe_mean: number; safe_sd: number; promise: number }
export type Bundle = {
  share: { species: Record<string, Species>; age_edges: number[]; cap: number; floor: number; late: number; average: number; highest: number }
  windows: number[]; shared_luck: number; units: Record<string, Unit>
  tests: { pets: Pet[]; chances: number[]; months: MonthCase[] }
}
export type Pet = Record<string, number>

function level(b: Bundle, name: string, x: number): string {
  if (name === 'Age') return String(b.share.age_edges.findIndex((edge) => x <= edge) - 1)
  return String(x)
}

/** Chance of a home within 90 days, from the animal itself. Nothing the rescuer decides is used, such as photos, text, fee or group size. */
export function chanceOfHome(b: Bundle, pet: Pet): number {
  const species = b.share.species[String(pet.Type)]
  if (!species) throw new Error('Unknown species')
  let logOdds = species.base
  for (const [name, table] of Object.entries(species.steps)) {
    if (!Number.isFinite(pet[name])) throw new Error(`Missing value: ${name}`)
    logOdds += table[level(b, name, pet[name])] ?? table.other
  }
  return 1 / (1 + Math.exp(-logOdds))
}

/** How much one adoption counts when the pool is split. 1 is the average adopted pet. */
export function shareWeight(b: Bundle, chance: number): number {
  const { late, floor, average, cap } = b.share
  return Math.min(1 / Math.max(chance + (1 - chance) * late, floor) / average, cap)
}
