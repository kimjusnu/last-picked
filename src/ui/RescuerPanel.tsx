import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { ageText } from '../../shared/pets.ts'
import { CHECK_ABOVE, WAIT_MONTHS } from '../../shared/rules.ts'
import type { Pet, State, Use } from '../api.ts'
import { ring } from '../theme.ts'
import { Figure, Panel, rm, Tag } from './parts.tsx'
import { PetFace } from './PetFace.tsx'

type Props = { state: State; chosen?: Pet; busy: boolean; onChoose: (id: string) => void; onAdopted: (id: string) => void; onRelist: (id: string) => void; onChecked: (rescuer: string) => void; onJudged: (pet: string, right: boolean) => void; onAdd: () => void }
/** Opens WhatsApp with a ready message, so the rescuer can send it from their own phone. */
const reminder = (pet: Pet) => `https://wa.me/?text=${encodeURIComponent(`Hi, is ${pet.name} still with you, and as listed? Please answer here with the shop account that used the voucher: ${location.origin}${location.pathname}#/a/${pet.token}`)}`
const sum = (uses: Use[], ...status: Use['status'][]) => uses.reduce((a, u) => a + (status.includes(u.status) ? u.share : 0), 0)

export function RescuerPanel({ state, chosen, busy, onChoose, onAdopted, onRelist, onChecked, onJudged, onAdd }: Props) {
  const rescuer = chosen?.rescuer ?? 'Mei'
  const mine = state.uses.filter((u) => u.rescuer === rescuer)
  const held = sum(mine, 'held', 'doubted'), doubted = state.pets.find((p) => p.rescuer === rescuer && p.doubted === 1)
  const wrong = !state.visitor.checked.includes(rescuer) && state.pets.find((p) => p.rescuer === rescuer && p.doubted === 3)
  const silent = mine.filter((u) => u.status === 'waiting').flatMap((u) => { const pet = state.pets.find((p) => p.id === u.pet && p.token); return pet ? [{ u, pet }] : [] })
  return (
    <Panel title="3. The rescuer earns" note="The harder the pet was to home, the bigger the share" action={<Button size="small" onClick={onAdd}>Add a pet</Button>}>
      <Box key={rescuer} sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}><Figure label={`${rescuer}, on the way`} value={rm(sum(mine, 'pending', 'waiting', 'doubted', 'held'))} tone="wait" /><Figure label={`${rescuer}, paid`} value={rm(sum(mine, 'paid'))} tone="good" /></Box>
      {doubted ? (
        <Alert severity="info" variant="outlined" sx={{ borderRadius: '10px' }}>
          A family said that {doubted.name} is not as listed. Until a person has checked, {rescuer} is paid nothing{held > 0 && `, and ${rm(held)} waits`}. Was the listing right?
          <Stack direction="row" sx={{ gap: 1, mt: 1 }}><Button size="small" disabled={busy} onClick={() => onJudged(doubted.id, true)}>It was right</Button><Button size="small" disabled={busy} onClick={() => onJudged(doubted.id, false)}>It was wrong</Button></Stack>
        </Alert>
      ) : (held > 0 || wrong) && <Alert severity="info" variant="outlined" sx={{ borderRadius: '10px' }} action={<Button size="small" disabled={busy} onClick={() => onChecked(rescuer)}>Mark as checked</Button>}>{wrong ? <>The listing of {wrong.name} was wrong. Until a person has checked {rescuer} again, {rescuer} is paid nothing{held > 0 && `, and ${rm(held)} waits`}.</> : <>{rm(held)} waits for a check. Above {rm(CHECK_ABOVE, 0)} in total, a person checks the rescuer once.</>}</Alert>}
      {silent.map(({ u, pet }) => <Alert key={u.id} severity="warning" variant="outlined" sx={{ borderRadius: '10px' }} action={<Button size="small" href={reminder(pet)} target="_blank" rel="noreferrer">Ask again</Button>}>{pet.name}'s family has not answered yet. Without an answer, {rm(u.share)} lapses when month {u.month + WAIT_MONTHS} is paid out.</Alert>)}
      <Stack component="ul" sx={{ gap: 0.5, m: 0, p: 0, listStyle: 'none', maxHeight: 330, overflowY: 'auto' }}>
        {state.pets.filter((p) => !p.crowd).map((p) => (
          <Stack component="li" key={p.id} direction="row" sx={{ alignItems: 'center', gap: 1, borderRadius: '10px', pr: 1, bgcolor: p.id === chosen?.id ? '#fff' : 'transparent', boxShadow: p.id === chosen?.id ? ring : 'none', m: '1px' }}>
            <Box component="button" onClick={() => onChoose(p.id)} aria-pressed={p.id === chosen?.id} sx={{ all: 'unset', flex: 1, minWidth: 0, p: 0.9, display: 'flex', gap: 1.1, alignItems: 'center', cursor: 'pointer', borderRadius: '10px', '&:focus-visible': { outline: '2px solid #0A0A0A' } }}>
              <PetFace traits={p.traits} size={38} />
              <Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 500 }}>{p.name}</Typography><Typography noWrap variant="body2" sx={{ color: 'text.secondary' }}>{ageText(p.traits.Age)}, {p.rescuer}</Typography></Box>
            </Box>
            <Typography sx={{ fontWeight: 600, letterSpacing: '-.02em' }} aria-label={`share ${p.weight.toFixed(1)} times the average`}>×{p.weight.toFixed(1)}</Typography>
            {p.status === 'listed' ? <Button size="small" disabled={busy} onClick={() => onAdopted(p.id)}>Adopted</Button> : p.status === 'returned' ? <Button size="small" disabled={busy} onClick={() => onRelist(p.id)}>List again</Button> : <Tag tone="good">Home</Tag>}
          </Stack>
        ))}
      </Stack>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>×1 is the share of an average adopted pet. Pets that find a home quickly count for less. A visitor's voucher always counts ×1. Most homes in this pool are simulated.</Typography>
    </Panel>
  )
}
