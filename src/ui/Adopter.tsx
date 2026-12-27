import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import type { Pet as Traits } from '../../shared/model.ts'
import { listed } from '../../shared/pets.ts'
import { VOUCHERS } from '../../shared/rules.ts'
import type { Action, Link, Status } from '../api.ts'
import { rm, Tag } from './parts.tsx'
import { Refusal, Voucher } from './Voucher.tsx'

type Props = { link: Link; busy: boolean; demo?: boolean; refused?: string; onAct: (action: Action, body?: unknown) => void }
export const STEPS: Record<Status, [tone: 'wait' | 'good' | 'bad' | 'plain', text: string]> = {
  pending: ['wait', 'not paid out yet'], waiting: ['wait', 'needs your answer'], doubted: ['wait', 'being checked'], held: ['wait', 'being checked'],
  paid: ['good', 'paid out'], cancelled: ['bad', 'cancelled'], lapsed: ['plain', 'no answer, so not paid'],
}

/** What the new family sees. The same component runs on the demo board and on the family's own phone. */
export function Adopter({ link, busy, demo = false, refused, onAct }: Props) {
  if (link.returned) return <Typography>Thank you for telling us. {link.name} is back with {link.rescuer}. Vouchers that were not paid out yet are cancelled, and the brand is not billed for them.</Typography>
  if (!link.confirmed) return (
    <Stack sx={{ gap: 2 }}>
      <Typography>{link.rescuer} says {link.name} now lives with you. Is that right?</Typography>
      <Button variant="contained" disabled={busy} onClick={() => onAct('confirm')}>Yes, {link.name} is home</Button>
    </Stack>
  )
  const now = link.uses.find((u) => u.month === link.month && u.status !== 'cancelled')
  return (
    <Stack sx={{ gap: 2 }}>
      {link.asking && <StillHome link={link} busy={busy} demo={demo} refused={refused} onAct={onAct} />}
      {now ? <Alert severity="success" variant="outlined" sx={{ borderRadius: '10px' }}>You saved {rm(now.off, 0)}, and the brand put {rm(now.fee, 0)} into the pool. The pool is shared by all rescuers, and {link.rescuer}'s part is about {rm(now.share)}.</Alert>
        : link.asking ? null
        : link.cameBack ? <Typography>{link.name} came back to {link.rescuer} this month, so the voucher for the new home opens next month.</Typography>
        : link.places ? <Voucher kind={link.kind} owner="This family" busy={busy} demo={demo} refused={refused} onUse={(body) => onAct('use', body)}><Offer link={link} /></Voucher>
        : <Typography>All vouchers for new customers are taken this month. {link.name}'s voucher opens again next month.</Typography>}
      {link.uses.length > 0 && <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>{link.uses.map((u) => <Tag key={u.id} tone={STEPS[u.status][0]}>Month {u.month}: {STEPS[u.status][1]}</Tag>)}</Stack>}
      {!link.asking && <Box sx={{ pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}><Changed link={link} busy={busy} onAct={onAct} /></Box>}
      {link.doubt > 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{link.doubt === 1 ? `You told us ${link.name} is not as listed, so ${link.name} now counts as little as the easiest pet to home. ${link.rescuer} is paid again once a person has checked.` : link.doubt === 3 ? `A person has checked. The listing was wrong, so ${link.name} counts as little as the easiest pet to home.` : 'A person has checked. The listing was right.'}</Typography>}
    </Stack>
  )
}

function StillHome({ link, busy, demo, refused, onAct }: Props) {
  return (
    <Stack sx={{ gap: 1.25, p: 1.5, borderRadius: '10px', bgcolor: 'rgba(10,10,10,.03)' }}>
      <Typography sx={{ fontWeight: 500 }}>It has been 30 days. Is {link.name} still with you?</Typography>
      <Typography variant="body2">Listed as: {listed(link.traits as Traits)}.</Typography>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}><Button variant="contained" disabled={busy} onClick={() => onAct('home', { home: true, payer: 'self' })}>Still home</Button><NotAsListed busy={busy} onAct={onAct} /><Button disabled={busy} onClick={() => onAct('home', { home: false, payer: 'self' })}>Went back</Button></Stack>
      <Refusal why={refused} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{link.rescuer} is paid once you answer, and this month's voucher opens. Only the shop account that used the voucher can answer.</Typography>
      {demo && <Button size="small" sx={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => onAct('home', { home: true, payer: 'rescuer' })}>Test the rules: answer as {link.rescuer}</Button>}
    </Stack>
  )
}

const NotAsListed = ({ busy, onAct }: Pick<Props, 'busy' | 'onAct'>) => <Button disabled={busy} onClick={() => onAct('home', { home: true, asListed: false, payer: 'self' })}>Home, but not as listed</Button>

/** Always within reach, because a pet can go back at any time. Two clicks, because it changes money. */
function Changed({ link, busy, onAct }: Pick<Props, 'link' | 'busy' | 'onAct'>) {
  const [asked, setAsked] = useState(false)
  if (!asked) return <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setAsked(true)}>Something changed? Tell us</Button>
  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="body2">{link.name} was listed as: {listed(link.traits as Traits)}.</Typography>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={() => onAct('home', { home: false, payer: 'self' })}>{link.name} went back to {link.rescuer}</Button>{!link.doubt && <NotAsListed busy={busy} onAct={onAct} />}<Button onClick={() => setAsked(false)}>Cancel</Button>
      </Stack>
    </Stack>
  )
}

function Offer({ link }: { link: Link }) {
  const { fee, off } = VOUCHERS[link.kind]
  return <Typography>{rm(off, 0)} off {link.kind === 'first' ? `${link.name}'s first food shop` : `this month's food for ${link.name}`}. The brand also pays {rm(fee, 0)} into the rescuers' pool, and about {rm(link.next)} of the pool goes to {link.rescuer}, who took {link.name} in.</Typography>
}
