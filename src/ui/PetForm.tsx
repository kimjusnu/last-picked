import { Box, Button, MenuItem, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useState } from 'react'
import { ageText } from '../../shared/pets.ts'

export type PetInput = { name: string; Type: number; Age: number; Breed1: number; MaturitySize: number; FurLength: number; Health: number; Color1: number }
export const FIRST_PET: PetInput = { name: 'Bruno', Type: 1, Age: 48, Breed1: 307, MaturitySize: 2, FurLength: 1, Health: 1, Color1: 1 }
const PURE: Record<number, number> = { 1: 141, 2: 266 }
const CHOICES: [keyof PetInput, string, [number, string][]][] = [
  ['MaturitySize', 'Size when grown', [[1, 'Small'], [2, 'Medium'], [3, 'Large'], [4, 'Extra large']]], ['FurLength', 'Fur', [[1, 'Short'], [2, 'Medium'], [3, 'Long']]],
  ['Health', 'Health', [[1, 'Healthy'], [2, 'Minor injury'], [3, 'Serious injury']]],
  ['Color1', 'Main colour', [[1, 'Black'], [2, 'Brown'], [3, 'Golden'], [4, 'Yellow'], [5, 'Cream'], [6, 'Grey'], [7, 'White']]],
]
const ages = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 24, 36, 48, 60, 84, 120]

export function PetFields({ pet, onChange }: { pet: PetInput; onChange: (p: PetInput) => void }) {
  const set = (k: keyof PetInput, v: number) => onChange({ ...pet, [k]: v })
  return (
    <Stack sx={{ gap: 2.25 }}>
      <ToggleButtonGroup exclusive value={pet.Type} aria-label="Species" onChange={(_, v: number | null) => v && onChange({ ...pet, Type: v, Breed1: pet.Breed1 === 307 ? 307 : PURE[v] })}><ToggleButton value={1}>Dog</ToggleButton><ToggleButton value={2}>Cat</ToggleButton></ToggleButtonGroup>
      <Box><Typography id="age-label" variant="h3">Age: {ageText(pet.Age)}</Typography><Slider aria-labelledby="age-label" value={Math.max(ages.indexOf(pet.Age), 0)} min={0} max={ages.length - 1} onChange={(_, i) => set('Age', ages[i as number])} getAriaValueText={(i) => ageText(ages[i])} /></Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
        <TextField select size="small" label="Breed" value={pet.Breed1 === 307 ? 0 : 1} onChange={(e) => set('Breed1', Number(e.target.value) ? PURE[pet.Type] : 307)}><MenuItem value={0}>Mixed</MenuItem><MenuItem value={1}>{pet.Type === 1 ? 'Labrador' : 'Domestic short hair'}</MenuItem></TextField>
        {CHOICES.map(([k, label, options]) => <TextField key={k} select size="small" label={label} value={pet[k]} onChange={(e) => set(k, Number(e.target.value))}>{options.map(([v, text]) => <MenuItem key={v} value={v}>{text}</MenuItem>)}</TextField>)}
      </Box>
    </Stack>
  )
}

export function PetForm({ busy, onSave }: { busy: boolean; onSave: (p: PetInput) => void }) {
  const [pet, setPet] = useState<PetInput>({ ...FIRST_PET, name: '' })
  return (
    <Stack component="form" sx={{ gap: 2.25, pt: 1 }} onSubmit={(e) => { e.preventDefault(); onSave(pet) }}>
      <TextField label="Name" size="small" required autoFocus value={pet.name} onChange={(e) => setPet({ ...pet, name: e.target.value })} slotProps={{ htmlInput: { maxLength: 24 } }} />
      <PetFields pet={pet} onChange={setPet} /><Button type="submit" variant="contained" disabled={busy}>Save pet</Button>
    </Stack>
  )
}
