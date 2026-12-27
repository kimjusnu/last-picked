import { Alert, Box, Link, Stack, Typography } from '@mui/material'
import { ageText } from '../../shared/pets.ts'
import { VOUCHERS } from '../../shared/rules.ts'
import type { Payer, Pet, State } from '../api.ts'
import { ring } from '../theme.ts'
import { STEPS } from './Adopter.tsx'
import { rm, Tag } from './parts.tsx'
import { PetFace } from './PetFace.tsx'
import { Voucher } from './Voucher.tsx'

type Props = { state: State; chosen?: Pet; busy: boolean; refused?: string; onChoose: (id: string) => void; onChecked: (rescuer: string) => void; onShop: (pet: Pet, body: { spend: string; payer: Payer }) => void }

/** For people who cannot adopt. They still shop for pet food, so they can do it for a pet that is waiting. */
export function VisitorPanel({ state, chosen, busy, refused, onChoose, onChecked, onShop }: Props) {
  const { picks, checked, kind, next, places, month, uses } = state.visitor
  const petOf = (id: string) => state.pets.find((p) => p.id === id)
  const used = uses.find((u) => u.month === month)
  const shown = picks.flatMap((id) => petOf(id) ?? [])
  const waits = chosen?.status === 'listed' && !checked.includes(chosen.rescuer), doubted = state.pets.some((p) => p.rescuer === chosen?.rescuer && p.doubted === 1)
  const pet = chosen?.status === 'listed' && !waits ? chosen : shown[0]
  const list = pet && !shown.includes(pet) ? [...shown, pet] : shown
  return (
    <Stack sx={{ gap: 2 }}>
      {used ? <Alert severity="success" variant="outlined" sx={{ borderRadius: '10px' }}>You saved {rm(used.off, 0)}, and the brand put {rm(used.fee, 0)} into the pool. About {rm(used.share)} goes to {petOf(used.pet)?.rescuer}, who looks after {petOf(used.pet)?.name}.</Alert>
        : !pet ? <Typography>No pet is waiting right now. Add one on the right.</Typography>
        : !places ? <Typography>All vouchers for new customers are taken this month. Please come back next month.</Typography>
        : <Voucher kind={kind} owner="This visitor" busy={busy} demo refused={refused} onUse={(body) => onShop(pet, body)}>
            <Typography>You cannot adopt, but you have a pet at home. Shop for its food and help one of these. Our model says they are the least likely to find a home soon.</Typography>
            <Stack role="radiogroup" aria-label="Pet you shop for" sx={{ gap: 0.5 }}>{list.map((p) => <Choice key={p.id} pet={p} on={p.id === pet.id} onPick={() => onChoose(p.id)} />)}</Stack>
            {waits && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{chosen.name} is not here yet. A person has to check {chosen.rescuer} first, because no family can confirm a pet that is still waiting. {!doubted && <Link component="button" disabled={busy} onClick={() => onChecked(chosen.rescuer)}>Mark as checked</Link>}</Typography>}
            <Typography variant="body2">{rm(VOUCHERS[kind].off, 0)} off for you. The brand pays {rm(VOUCHERS[kind].fee, 0)} into the rescuers' pool, and about {rm(next)} of the pool goes to {pet.rescuer}, who looks after {pet.name}.</Typography>
          </Voucher>}
      {uses.length > 0 && <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>{uses.map((u) => <Tag key={u.id} tone={STEPS[u.status][0]}>Month {u.month}: {STEPS[u.status][1]}</Tag>)}</Stack>}
    </Stack>
  )
}

function Choice({ pet, on, onPick }: { pet: Pet; on: boolean; onPick: () => void }) {
  return (
    <Box component="button" role="radio" aria-checked={on} onClick={onPick} sx={{ all: 'unset', boxSizing: 'border-box', p: 0.9, display: 'flex', gap: 1.1, alignItems: 'center', cursor: 'pointer', borderRadius: '10px', bgcolor: on ? '#fff' : 'transparent', boxShadow: on ? ring : 'none', '&:focus-visible': { outline: '2px solid #0A0A0A' } }}>
      <PetFace traits={pet.traits} size={38} />
      <Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 500 }}>{pet.name}</Typography><Typography noWrap variant="body2" sx={{ color: 'text.secondary' }}>{ageText(pet.traits.Age)}, {Math.round(pet.chance * 100)}% find a home in 90 days</Typography></Box>
    </Box>
  )
}
