import { Box, Slider, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import fairness from '../../shared/fairness.json'
import { chanceOfHome, shareWeight, type Bundle } from '../../shared/model.ts'
import { petFromInput, reasons } from '../../shared/pets.ts'
import { typicalShare, VOUCHERS } from '../../shared/rules.ts'
import { Figure, Panel, rm } from '../ui/parts.tsx'
import { PetFace } from '../ui/PetFace.tsx'
import { FIRST_PET } from '../ui/petChoices.ts'
import { PetFields } from '../ui/PetForm.tsx'

type Way = 'flat' | 'model'
const WAYS: Record<Way, string> = { flat: 'Same amount for every home', model: 'Weighed by our model' }
const SCALE = 1.4
const pct = (x: number) => `${Math.round(x * 100)}%`

export function Fair({ bundle }: { bundle: Bundle }) {
  return <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1.25fr' }, alignItems: 'start' }}><OnePet bundle={bundle} /><AllPets cap={bundle.share.cap} assumed={bundle.share.late} /></Box>
}

function OnePet({ bundle }: { bundle: Bundle }) {
  const [pet, setPet] = useState(FIRST_PET)
  const { chance, weight, why } = useMemo(() => { const p = petFromInput(pet); const c = chanceOfHome(bundle, p); return { chance: c, weight: shareWeight(bundle, c), why: reasons(bundle, p) } }, [bundle, pet])
  return (
    <Panel title="What is this pet's share?" note="Change anything. The model runs in your browser" action={<PetFace traits={pet} size={64} />}>
      <PetFields pet={pet} onChange={setPet} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <Figure label="Finds a home in 90 days" value={pct(chance)} /><Figure label="Share for this pet" value={`×${weight.toFixed(1)}`} note={`About ${rm(typicalShare(VOUCHERS.first.fee, weight))} for a first voucher in an average pool`} />
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{why.length ? `Compared with a typical 3-month-old ${pet.Type === 1 ? 'puppy' : 'kitten'}: ${why.map((r) => `${r.text} (${r.change > 0 ? '+' : '−'}${Math.abs(r.change * 100).toFixed(0)} points)`).join(', ')}.` : 'This is close to the typical pet on the site.'} These are patterns in past listings, not causes.</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>Photos, text, fee, group size and vaccination boxes do not count, because rescuers fill them in themselves. Counting photos would reward listings without one.</Typography>
    </Panel>
  )
}

function AllPets({ cap, assumed }: { cap: number; assumed: number }) {
  const [way, setWay] = useState<Way>('flat'); const [late, setLate] = useState(fairness.late.indexOf(assumed))
  const groups = [...fairness.groups].sort((a, b) => a.flat[late] - b.flat[late])
  return (
    <Panel title="What a rescuer earns per listing" note="14,993 real listings, tested on rescuers the model never saw. The line marks the average listing">
      <ToggleButtonGroup exclusive value={way} onChange={(_, v: Way | null) => v && setWay(v)} aria-label="Way to share the money">{(Object.keys(WAYS) as Way[]).map((k) => <ToggleButton key={k} value={k}>{WAYS[k]}</ToggleButton>)}</ToggleButtonGroup>
      <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none', gap: 1.1 }}>
        {groups.map((g) => {
          const x = g[way][late]
          return (
            <Box component="li" key={g.name} sx={{ display: 'grid', gridTemplateColumns: { xs: '9.5rem 1fr 2.8rem', sm: '13rem 1fr 3rem' }, gap: 1.25, alignItems: 'center' }}>
              <Typography variant="body2">{g.name}</Typography>
              <Box sx={{ position: 'relative', height: 18, bgcolor: 'rgba(10,10,10,.04)', borderRadius: '5px' }}>
                <Box sx={{ position: 'absolute', inset: 0, width: `${Math.min(x / SCALE, 1) * 100}%`, bgcolor: Math.abs(x - 1) > 0.1 ? '#f47230' : '#257de0', borderRadius: '5px', transition: 'width 700ms cubic-bezier(.22,1,.36,1), background-color 700ms' }} />
                <Box sx={{ position: 'absolute', top: -5, bottom: -5, left: `${100 / SCALE}%`, width: '2px', bgcolor: '#0A0A0A' }} />
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right' }}>{pct(x)}</Typography>
            </Box>
          )
        })}
      </Stack>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>Orange bars are more than 10% away from the average. Across {fairness.tested} groups we did not pick, this way is typically {(fairness.distance[way][late] * 100).toFixed(1)}% away from fair.</Typography>
      <Box>
        <Typography id="late-label" variant="h3">If {pct(fairness.late[late])} of the pets still waiting are adopted after day 90</Typography>
        <Slider aria-labelledby="late-label" value={late} min={0} max={fairness.late.length - 1} step={1} marks onChange={(_, v) => setLate(v as number)} />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>The data stops there, so we had to assume. Our weights are set for {pct(assumed)}, the same for every pet. PetFinder.my knows the real number. No pet counts for more than ×{cap}.</Typography>
      </Box>
    </Panel>
  )
}
