import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { RESCUER_PART } from '../../shared/rules.ts'
import type { State, Use } from '../api.ts'
import { Figure, Panel, rm } from './parts.tsx'

const STEP = 10
const add = (uses: Use[], what: (u: Use) => number) => uses.reduce((a, u) => a + what(u), 0)

export function BrandPanel({ state, busy, onBudget }: { state: State; busy: boolean; onBudget: (homes: number) => void }) {
  const { month, closing, budget, region, uses } = state
  const fresh = uses.filter((u) => u.month === month && u.kind === 'first').length
  const open = closing ? month - 1 : month
  const pool = uses.filter((u) => u.month <= open && (u.status === 'pending' || u.status === 'waiting'))
  const fees = add(pool, (u) => u.fee), rescuers = Math.floor(fees * RESCUER_PART)
  return (
    <Panel title="2. The brand pays" note="A pet food brand pays only when someone really shops">
      <Figure key={month} label={`New customers in month ${month}`} value={`${fresh} of ${budget}`} note="The brand sets this limit" tone="wait" />
      <LinearProgress variant="determinate" value={budget ? Math.min((fresh / budget) * 100, 100) : 0} aria-label="New customers reached" sx={{ height: 6, borderRadius: 9, bgcolor: 'rgba(10,10,10,.07)' }} />
      <Typography variant="h3" component="h3">Next payout, if every family confirms</Typography>
      <Rows rows={[[`Pool from ${pool.length} vouchers`, fees], ['For rescuers', rescuers], ['PetFinder.my keeps, to run this', fees - rescuers]]} />
      <Bill uses={uses} />
      <Box>
        <Button disabled={busy} onClick={() => onBudget(budget + STEP)}>Raise the limit to {budget + STEP}</Button>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>For Selangor we expect about {region.expected} new customers a month from adoptions. Before we have seen any vouchers used, we guarantee only {region.promise}. If fewer come, the brand gets the missing ones free next month.</Typography>
      </Box>
    </Panel>
  )
}

function Rows({ rows }: { rows: [label: string, sen: number][] }) {
  return (
    <Stack component="dl" sx={{ m: 0, gap: 0.75 }}>
      {rows.map(([label, sen]) => (
        <Stack key={label} direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}><Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography><Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600 }}>{rm(sen)}</Typography></Stack>
      ))}
    </Stack>
  )
}

/** What the brand has spent since the start, including discounts for pets that went back. */
function Bill({ uses }: { uses: Use[] }) {
  const billed = uses.filter((u) => u.status === 'paid' || u.status === 'held'), back = uses.filter((u) => u.status === 'cancelled')
  return (
    <>
      <Typography variant="h3" component="h3">Since the start</Typography>
      <Rows rows={[['Discounts already given', add(uses, (u) => u.off)], ['Billed for the pool', add(billed, (u) => u.fee)]]} />
      {back.length > 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>For pets that went back, the brand is not billed. Their discounts of {rm(add(back, (u) => u.off))} are already spent.</Typography>}
    </>
  )
}
