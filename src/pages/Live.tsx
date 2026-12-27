import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import { ageText } from '../../shared/pets.ts'
import { link as callLink, post, start, type Link, type Pet, type State } from '../api.ts'
import { Adopter } from '../ui/Adopter.tsx'
import { BrandPanel } from '../ui/BrandPanel.tsx'
import { Panel } from '../ui/parts.tsx'
import { PetFace } from '../ui/PetFace.tsx'
import { PetForm } from '../ui/PetForm.tsx'
import { RescuerPanel } from '../ui/RescuerPanel.tsx'
import { VisitorPanel } from '../ui/VisitorPanel.tsx'

type Shopper = 'family' | 'visitor'
const firstToShow = (pets: Pet[]) => pets.find((p) => p.name === 'Bruno' && p.token) ?? pets.find((p) => p.token)
const about = (t: Record<string, number>) => `${t.Type === 1 ? 'Dog' : 'Cat'}, ${ageText(t.Age)} old`

export function Live() {
  const [state, setState] = useState<State>(); const [chosen, setChosen] = useState<string>(); const [view, setView] = useState<Link>()
  const [error, setError] = useState(''); const [refused, setRefused] = useState(''); const [busy, setBusy] = useState(false); const [adding, setAdding] = useState(false); const [shopper, setShopper] = useState<Shopper>('family')

  /** A refused voucher is shown right under its button, every other problem at the top. */
  const run = useCallback(async (job: () => Promise<unknown>, show = setError) => {
    setBusy(true); setError(''); setRefused('')
    try { await job() } catch (e) { show((e as Error).message) } finally { setBusy(false) }
  }, [])
  const open = useCallback(async (s: State, id?: string) => {
    const p = s.pets.find((x) => x.id === id) ?? firstToShow(s.pets)
    setState(s); setChosen(p?.id); setView(p?.token ? await callLink(p.token) : undefined)
  }, [])
  useEffect(() => { void run(async () => open(await start())) }, [run, open])

  if (!state) return error ? <Alert severity="error" action={<Button onClick={() => void run(async () => open(await start()))}>Try again</Button>}>{error}</Alert> : <LinearProgress aria-label="Loading the demo" />
  const pet = state.pets.find((p) => p.id === chosen)
  const choose = (id: string) => void run(async () => open(state, id))
  const act = (path: string, body?: unknown, id = chosen) => void run(async () => open(await post(path, body), id))

  return (
    <Stack sx={{ gap: 2 }}>
      {error && <Alert severity="warning" onClose={() => setError('')}>{error}</Alert>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1.05fr 1fr 1.1fr' }, alignItems: 'start' }}>
        <Panel title="1. Someone shops" action={shopper === 'family' && pet?.token ? <Button size="small" href={`#/a/${pet.token}`} target="_blank">Phone view</Button> : undefined}>
          <ToggleButtonGroup exclusive size="small" value={shopper} aria-label="Who shops" onChange={(_, v: Shopper | null) => v && (setShopper(v), setRefused(''))}><ToggleButton value="family">They adopted</ToggleButton><ToggleButton value="visitor">They cannot adopt</ToggleButton></ToggleButtonGroup>
          {shopper === 'visitor' ? <VisitorPanel key={state.visitor.kind} state={state} chosen={pet} busy={busy} refused={refused} onChoose={choose} onChecked={(rescuer) => act('checked', { rescuer })} onShop={(p, body) => void run(async () => open(await post('visitor', { pet: p.id, ...body }), p.id), setRefused)} /> : <>
            {pet && <Stack direction="row" sx={{ gap: 1.75, alignItems: 'center' }}><PetFace traits={pet.traits} /><Box><Typography sx={{ fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-.02em' }}>{pet.name}</Typography><Typography variant="body2" sx={{ color: 'text.secondary' }}>{about(pet.traits)}<br />Taken in by {pet.rescuer}</Typography></Box></Stack>}
            {view && pet?.token ? <Adopter key={`${pet.token}${view.kind}`} demo link={view} busy={busy} refused={refused} onAct={(a, b) => void run(async () => { await callLink(pet.token!, a, b); await open(await start(), pet.id) }, a === 'use' || view.asking ? setRefused : setError)} /> : <Typography sx={{ color: 'text.secondary' }}>Press “Adopted” next to a pet, and its new family gets a link.</Typography>}
          </>}
        </Panel>
        <BrandPanel state={state} busy={busy} onBudget={(homes) => act('budget', { homes })} />
        <RescuerPanel state={state} chosen={pet} busy={busy} onChoose={choose} onAdopted={(id) => act(`pets/${id}/adopted`, {}, id)} onRelist={(id) => act(`pets/${id}/relist`, {}, '')} onChecked={(rescuer) => act('checked', { rescuer })} onJudged={(id, right) => act(`pets/${id}/judged`, { right })} onAdd={() => setAdding(true)} />
      </Box>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button variant="contained" disabled={busy} onClick={() => act('advance', {})}>{state.closing ? `Close month ${state.month - 1} and pay out` : 'Let 30 days pass'}</Button>
        <Button disabled={busy} onClick={() => void run(async () => open(await start(true)))}>Start over</Button>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{state.closing ? `Month ${state.month - 1} is over. Families have two weeks to say if the pet is still home. Then the confirmed vouchers are billed and split, once.` : `Month ${state.month}. When it ends, we ask the families if the pet is still home.`}</Typography>
      </Stack>
      <Dialog open={adding} onClose={() => setAdding(false)} fullWidth maxWidth="sm"><DialogTitle>Add a pet</DialogTitle><DialogContent>
        <PetForm busy={busy} onSave={(body) => void run(async () => { await open(await post('pets', body), chosen); setAdding(false) })} />{error && <Alert severity="warning" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent></Dialog>
    </Stack>
  )
}
