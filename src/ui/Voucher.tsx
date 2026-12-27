import { Alert, Button, InputAdornment, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { VOUCHERS, type Kind } from '../../shared/rules.ts'
import type { Payer } from '../api.ts'
import { rm } from './parts.tsx'

type Props = { kind: Kind; owner: string; busy: boolean; demo: boolean; refused?: string; children: ReactNode; onUse: (body: { spend: string; payer: Payer }) => void }

export const Refusal = ({ why }: { why?: string }) => why && <Alert severity="warning" variant="outlined" sx={{ borderRadius: '10px' }}><b>Refused.</b> {why}. Nobody is billed or paid.</Alert>

/** The purchase form, the same for a family and for a visitor. */
export function Voucher({ kind, owner, busy, demo, refused, children, onUse }: Props) {
  const [spend, setSpend] = useState('60'); const [payer, setPayer] = useState<Payer>('self')
  const payers: [Payer, string][] = [['self', owner], ['customer', 'Old customer'], ['rescuer', 'Rescuer']]
  return (
    <>
      {children}
      <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
        <TextField size="small" label="Your purchase" value={spend} onChange={(e) => setSpend(e.target.value)} helperText={`From ${rm(VOUCHERS[kind].from, 0)}`} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">RM</InputAdornment> } }} sx={{ width: 130 }} />
        <Button variant="contained" disabled={busy} onClick={() => onUse({ spend, payer })}>Use voucher</Button>
      </Stack>
      <Refusal why={refused} />
      {demo && (
        <Stack sx={{ gap: 0.75 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>Test the rules: pay from another shop account. The shop's sign-in is simulated here.</Typography>
          <ToggleButtonGroup exclusive size="small" value={payer} aria-label="Shop account that pays" onChange={(_, v: Payer | null) => v && setPayer(v)}>{payers.map(([k, label]) => <ToggleButton key={k} value={k}>{label}</ToggleButton>)}</ToggleButtonGroup>
        </Stack>
      )}
    </>
  )
}
