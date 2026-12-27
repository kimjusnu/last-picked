import { STATES } from '../../shared/pets.ts'

export type PetInput = { name: string; Type: number; Age: number; Gender: number; State: number; Breed1: number; MaturitySize: number; FurLength: number; Health: number; Color1: number }
export const FIRST_PET: PetInput = { name: 'Bruno', Type: 1, Age: 48, Gender: 1, State: STATES.Selangor, Breed1: 307, MaturitySize: 2, FurLength: 1, Health: 1, Color1: 1 }
export const CHOICES: [keyof PetInput, string, [number, string][]][] = [
  ['Gender', 'Sex', [[1, 'Male'], [2, 'Female']]],
  ['MaturitySize', 'Size when grown', [[1, 'Small'], [2, 'Medium'], [3, 'Large'], [4, 'Extra large']]], ['FurLength', 'Fur', [[1, 'Short'], [2, 'Medium'], [3, 'Long']]],
  ['Health', 'Health', [[1, 'Healthy'], [2, 'Minor injury'], [3, 'Serious injury']]],
  ['Color1', 'Main colour', [[1, 'Black'], [2, 'Brown'], [3, 'Golden'], [4, 'Yellow'], [5, 'Cream'], [6, 'Grey'], [7, 'White']]],
  ['State', 'Area', Object.entries(STATES).map(([name, code]) => [code, name])],
]
