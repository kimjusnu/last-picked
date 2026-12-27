import { Alert, Box, MenuItem, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import type { Bundle } from '../../shared/model.ts'
import { forecast, safeUses, unitOf, usualMonth, type Region } from '../../shared/promise.ts'
import { VOUCHERS } from '../../shared/rules.ts'
import { Figure, Panel, rm } from '../ui/parts.tsx'

const AREAS: Region['state'][] = ['Selangor', 'Kuala Lumpur', 'Other states']
const EACH = VOUCHERS.first.fee + VOUCHERS.first.off
const FIRST_GUESS = 15
const weekOf = (month: number) => Math.round((month * 7) / 30)

function Dial({ label, value, max, step = 5, suffix = '', onChange }: { label: string; value: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void }) {
  return <Box><Typography variant="h3" component="label">{label}: {value}{suffix}</Typography><Slider aria-label={label} value={value} min={0} max={max} step={step} onChange={(_, v) => onChange(v as number)} /></Box>
}

export function PromisePage({ bundle }: { bundle: Bundle }) {
  const [r, setR] = useState<Region>(() => usualMonth(bundle, 2, 'Selangor')); const [homes, setHomes] = useState(0); const [rate, setRate] = useState(FIRST_GUESS)
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1.1fr' }, alignItems: 'start' }}>
      <Area bundle={bundle} r={r} onChange={setR} />
      <Guarantee bundle={bundle} r={r} homes={homes} rate={rate} onHomes={setHomes} onRate={setRate} />
    </Box>
  )
}

function Area({ bundle, r, onChange }: { bundle: Bundle; r: Region; onChange: (r: Region) => void }) {
  const set = (x: Partial<Region>) => onChange({ ...r, ...x })
  return (
    <Panel title="Next month in one area" note="Starts from an ordinary month. Move the sliders to try your own">
      <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
        <ToggleButtonGroup exclusive value={r.type} aria-label="Species" onChange={(_, v: 1 | 2 | null) => v && onChange(usualMonth(bundle, v, r.state))}><ToggleButton value={2}>Cats</ToggleButton><ToggleButton value={1}>Dogs</ToggleButton></ToggleButtonGroup>
        <TextField select size="small" label="Area" value={r.state} onChange={(e) => onChange(usualMonth(bundle, r.type, e.target.value as Region['state']))} sx={{ minWidth: 150 }}>{AREAS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
      </Stack>
      <Dial label="Pets waiting now" value={r.waiting} max={800} step={1} onChange={(v) => set({ waiting: v })} />
      <Dial label="Listed in the last 30 days" value={r.arrivals} max={800} step={1} onChange={(v) => set({ arrivals: v, week: weekOf(v) })} />
      <Dial label="Of these, in the last 7 days" value={r.week} max={400} step={1} onChange={(v) => set({ week: v, arrivals: Math.max(r.arrivals, v) })} />
      <Dial label="Listed in a usual month (median)" value={r.usualArrivals} max={800} step={1} onChange={(v) => set({ usualArrivals: v })} />
      <Dial label="Under six months old" value={Math.round(r.young * 100)} max={100} suffix="%" onChange={(v) => set({ young: v / 100 })} />
    </Panel>
  )
}

type GuaranteeProps = { bundle: Bundle; r: Region; homes: number; rate: number; onHomes: (v: number) => void; onRate: (v: number) => void }
function Guarantee({ bundle, r, homes, rate, onHomes, onRate }: GuaranteeProps) {
  const f = useMemo(() => forecast(bundle, r), [bundle, r])
  const p = safeUses(f, homes, Math.round((homes * rate) / 100)); const { broken } = bundle.units[unitOf(r)]
  return (
    <Panel title="How many new customers can we guarantee?" note="A customer counts when the family uses the voucher">
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <Figure label="Adoptions we expect" value={`${Math.round(f.mean)}`} note={`${f.unusual ? 'Wide range' : '90% range'}, ${Math.round(f.low)} to ${Math.round(f.high)}`} />
        <Figure label="We guarantee" value={`${p.homes} customer${p.homes === 1 ? '' : 's'}`} note={`${rm(p.homes * EACH, 0)} for the brand, discounts included`} tone="good" />
      </Box>
      {f.unusual && <Alert severity="warning" variant="outlined" sx={{ borderRadius: '10px' }}>This is not a usual month. The range now covers two stories, that the change stops today or that it goes on. We guarantee only what the lower one supports. In our tests we noticed fewer than two in three new waves within five days.</Alert>}
      <Typography variant="body2">We expect about {Math.round(f.mean * p.rate)} families to use the voucher. The brand may take them all, up to its own limit, and pays only for those who come. If fewer than {p.homes} come, it gets the missing ones free next month.</Typography>
      <Dial label="Adoptions seen so far with this brand" value={homes} max={600} step={25} onChange={onHomes} />
      <Dial label="Families who used the voucher" value={rate} max={80} suffix="%" onChange={onRate} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{homes === 0 ? `With no history we start from a guess of about ${FIRST_GUESS}%, so the first contract is tiny. Move the slider to see it grow.` : `After ${homes} adoptions we expect about ${Math.round(p.rate * 100)}% will use it, and the guarantee follows.`}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>On real listings, a safe number of adoptions for this area turned out too high {Math.round(broken * 100)}% of the time. We aim for 10%. Listing dates and voucher use are simulated in our tests, because the data has neither.</Typography>
    </Panel>
  )
}
