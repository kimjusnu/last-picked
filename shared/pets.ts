import { chanceOfHome, type Bundle, type Pet } from './model.ts'

const MIXED = 307
const SHORT_HAIR_CAT = 266
export const STATES = { Selangor: 41326, 'Kuala Lumpur': 41401, Penang: 41327, Johor: 41336, Perak: 41330 } as const

/** The most common listing of each species. Used to fill gaps and to explain a weight. */
export function typicalPet(type: 1 | 2): Pet {
  return {
    Type: type, Age: 3, Breed1: type === 1 ? MIXED : SHORT_HAIR_CAT, Breed2: 0, Gender: 2, Color1: 1, Color2: 0, Color3: 0,
    MaturitySize: 2, FurLength: 1, Health: 1, State: STATES.Selangor, PureBreed: type === 1 ? 0 : 1,
  }
}

const LIMITS: Record<string, [number, number]> = {
  Type: [1, 2], Age: [0, 255], Gender: [1, 3], MaturitySize: [1, 4], FurLength: [1, 3], Health: [1, 3], Color1: [1, 7], Breed1: [0, 307],
}

/** Builds a full pet from form input. Unknown fields are ignored, out-of-range numbers are refused. */
export function petFromInput(input: Record<string, unknown>): Pet {
  const type = Number(input.Type)
  if (type !== 1 && type !== 2) throw new Error('Choose dog or cat')
  const pet = { ...typicalPet(type) }
  for (const [key, [low, high]] of Object.entries(LIMITS)) {
    if (input[key] === undefined) continue
    const x = Number(input[key])
    if (!Number.isInteger(x) || x < low || x > high) throw new Error(`${key} must be a whole number from ${low} to ${high}`)
    pet[key] = x
  }
  if (input.State !== undefined) {
    if (!Object.values(STATES).includes(Number(input.State) as never)) throw new Error('Unknown state')
    pet.State = Number(input.State)
  }
  return { ...pet, PureBreed: pet.Breed1 === MIXED ? 0 : 1 }
}

export const ageText = (months: number) => (months >= 12 ? `${Math.floor(months / 12)} year${months >= 24 ? 's' : ''}` : `${months} month${months === 1 ? '' : 's'}`)

const WORDS: Record<string, (p: Pet) => string> = {
  Age: (p) => `${ageText(p.Age)} old`,
  Health: (p) => ['', 'healthy', 'minor injury', 'serious injury'][p.Health],
  MaturitySize: (p) => ['', 'small', 'medium size', 'large', 'extra large'][p.MaturitySize],
  FurLength: (p) => ['', 'short fur', 'medium fur', 'long fur'][p.FurLength],
  Gender: (p) => ['', 'male', 'female', 'mixed group'][p.Gender],
  Breed1: (p) => (p.Breed1 === MIXED ? 'mixed breed' : 'pure breed'),
}

/** What a listing claims, in the words a family can check. */
export const listed = (p: Pet) => [p.Type === 1 ? 'dog' : 'cat', ...['Age', 'Gender', 'Breed1', 'MaturitySize', 'FurLength', 'Health'].map((k) => WORDS[k](p))].join(', ')

/** The traits that move this pet's chance most, found by swapping each one for the typical value. */
export function reasons(b: Bundle, pet: Pet, count = 2): { text: string; change: number }[] {
  const base = typicalPet(pet.Type as 1 | 2)
  const now = chanceOfHome(b, pet)
  return Object.keys(WORDS)
    .filter((k) => pet[k] !== base[k])
    .map((k) => ({ text: WORDS[k](pet), change: now - chanceOfHome(b, { ...pet, [k]: base[k], ...(k === 'Breed1' ? { PureBreed: base.PureBreed } : {}) }) }))
    .filter((x) => Math.abs(x.change) >= 0.01)
    .sort((a, c) => Math.abs(c.change) - Math.abs(a.change))
    .slice(0, count)
}
