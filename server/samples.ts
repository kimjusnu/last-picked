// Made-up pets. None of them comes from the competition data.
type Sample = { name: string; rescuer: string; traits: Record<string, number> }
export const SAMPLE_PETS: Sample[] = [
  { name: 'Mochi', rescuer: 'Aina', traits: { Type: 2, Age: 2, Gender: 2, Breed1: 266, Color1: 5 } },
  { name: 'Kopi', rescuer: 'Farid', traits: { Type: 1, Age: 2, Gender: 1, Breed1: 307, Color1: 2 } },
  { name: 'Oyen', rescuer: 'Aina', traits: { Type: 2, Age: 24, Gender: 1, Breed1: 266, Color1: 3 } },
  { name: 'Tuah', rescuer: 'Farid', traits: { Type: 1, Age: 84, Gender: 1, Breed1: 307, Color1: 3, MaturitySize: 3 } },
  { name: 'Comel', rescuer: 'Siti', traits: { Type: 2, Age: 60, Gender: 2, Breed1: 266, Color1: 7 } },
  { name: 'Bruno', rescuer: 'Mei', traits: { Type: 1, Age: 48, Gender: 1, Breed1: 307, Color1: 1 } },
]
export const READY_PETS = ['Bruno', 'Mochi']

/** Other homes in the same month, so the pool has someone to share with. Mostly young, like real adoptions. */
const kinds: [type: 1 | 2, ages: number[]][] = [[2, [1, 2, 2, 3, 4, 6, 12, 24]], [1, [1, 2, 2, 3, 4, 6, 12, 36]]]
export const CROWD: Sample[] = kinds.flatMap(([type, ages]) => ages.map((Age, i) => ({ name: `Home ${i + 1}`, rescuer: `Rescuer ${type}-${i + 1}`, traits: { Type: type, Age, Gender: 1 + (i % 2), Breed1: type === 2 ? 266 : 307, Color1: 1 + (i % 3) } })))
