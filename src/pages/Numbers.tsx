import { Box, Button, Link, Slider, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import type { Bundle } from '../../shared/model.ts'
import { forecast, safeUses, usualMonth, type State } from '../../shared/promise.ts'
import { PLANS, yearly, yearOf, inRinggit, type Plan } from '../../shared/yearly.ts'
import { Figure, Panel } from '../ui/parts.tsx'

const ringgit = (x: number, d = 0) => `RM${x.toLocaleString('en-MY', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const DIALS: [keyof Plan, string, number, number, (v: number) => string][] = [
  ['adoptions', 'Adoptions a year', 12000, 1, (v) => Math.round(v).toLocaleString('en-MY')], ['join', 'New families who join', 100, 1, (v) => `${v}%`], ['first', 'Brand pays for the first voucher', 40, 1, (v) => ringgit(v)],
  ['monthly', 'Brand pays each month after', 10, 0.5, (v) => ringgit(v, 2)], ['leave', 'Families who stop each month', 50, 1, (v) => `${v}%`], ['insured', 'Families who take out insurance', 50, 1, (v) => `${v}%`], ['policy', 'Insurer pays per policy', 150, 5, (v) => ringgit(v)],
  ['visitors', 'Visitors who shop for a waiting pet', 3000, 100, (v) => v.toLocaleString('en-MY')],
]

/** What we would guarantee in a year of ordinary months, all six areas together. */
function guaranteed(b: Bundle, homes: number, uses: number) {
  const areas = (['Selangor', 'Kuala Lumpur', 'Other states'] as State[]).flatMap((state) => ([1, 2] as const).map((type) => forecast(b, usualMonth(b, type, state))))
  return 12 * areas.reduce((a, f) => a + safeUses(f, homes, uses).homes, 0)
}

export function Numbers({ bundle }: { bundle: Bundle }) {
  const [plan, setPlan] = useState<Plan>(PLANS.Middle); const y = yearly(plan), shown = inRinggit(y.raised)
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' }, alignItems: 'start' }}>
      <Panel title="What could this raise in a year?" note="One food brand and one insurance partner. Every number is our assumption, so change them">
        <Stack direction="row" sx={{ gap: 1 }}>{(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => <Button key={k} variant={plan === PLANS[k] ? 'contained' : 'text'} aria-pressed={plan === PLANS[k]} onClick={() => setPlan(PLANS[k])}>{k}</Button>)}</Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5 }}>
          {DIALS.map(([k, label, max, step, show]) => <Box key={k}><Typography variant="body2">{label}: <b>{show(plan[k])}</b></Typography><Slider size="small" aria-label={label} value={plan[k]} min={0} max={max} step={step} onChange={(_, v) => setPlan({ ...plan, [k]: v as number })} /></Box>)}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 1 }}><Figure label="Raised a year" value={ringgit(shown.raised)} note={`${Math.round(y.homes).toLocaleString('en-MY')} new families`} /><Figure label="To rescuers" value={ringgit(shown.rescuers)} tone="good" /><Figure label="To PetFinder.my" value={ringgit(shown.petfinder)} /></Box>
        <Typography variant="body2"><b>Where it comes from.</b> {ringgit(y.families)} from the food brand for families, {ringgit(y.insurance)} from insurance, and {ringgit(y.visitors)} from the food brand for visitors. No plan counts visitors, because nobody has tested that yet.</Typography>
        <Typography variant="body2"><b>What the brand gets.</b> It spends {ringgit(y.brandCost)} on each family in a year, discounts included. A family that spends RM60 in every month it stays buys {ringgit(y.brandSales)} of food.</Typography>
        <Typography variant="body2"><b>What we would guarantee.</b> Only {guaranteed(bundle, 0, 0).toLocaleString('en-MY')} new customers in the first year, and about {guaranteed(bundle, 300, 45).toLocaleString('en-MY')} once each area has seen 300 homes, if every month is an ordinary one. The rest is a forecast, and the brand pays only for families who come.</Typography>
        <RunningCost perFamily={y.food + y.policy} join={plan.join} />
      </Panel>
      <Sources />
    </Box>
  )
}

function RunningCost({ perFamily, join }: { perFamily: number; join: number }) {
  const groups = [yearOf(perFamily, 1000, 10 * join), yearOf(perFamily, join ? 100000 / join : 0, 1000)]
  const rows: [string, (g: (typeof groups)[number]) => number][] = [['Raised', (g) => g.raised], ['Paid to rescuers', (g) => -g.rescuers], ['Hosting and database, US$5 a month', (g) => -g.hosting], ['WhatsApp question after 30 days', (g) => -g.question], ['Emails, invitation and vouchers', (g) => -g.emails], ['Bank transfers, RM10 or more each', (g) => -g.transfers], ['Left for PetFinder.my', (g) => g.left]]
  return (
    <Box>
      <Typography variant="h3" component="h3" sx={{ mb: 1 }}>What 1,000 families bring and cost in a year</Typography>
      <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: '.8125rem', '& td, & th': { py: 0.6, borderTop: '1px solid rgba(10,10,10,.08)', fontWeight: 400, textAlign: 'left' }, '& thead th': { borderTop: 0, color: 'text.secondary' }, '& td, & thead th:not(:first-of-type)': { textAlign: 'right', pl: 1.5 }, '& td': { fontWeight: 600 } }}>
        <thead><tr><th scope="col">In the first year</th><th scope="col">1,000 adopt, {join}% join</th><th scope="col">1,000 join</th></tr></thead>
        <tbody>{rows.map(([label, of]) => <tr key={label}><th scope="row">{label}</th>{groups.map((g, i) => <td key={i}>{of(g) < 0 ? `−${ringgit(-of(g))}` : ringgit(of(g))}</td>)}</tr>)}</tbody>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>People's time is not in here. In the middle plan about 22 rescuers a year pass RM100 and need a person's check, and so does each rescuer whose pets are shown to visitors. Finding brands takes far more time. Every family is expected to answer after 30 days. A voucher without an answer brings nothing.</Typography>
    </Box>
  )
}

const Source = ({ href, children }: { href: string; children: string }) => <Link href={href} target="_blank" rel="noreferrer">{children}</Link>
function Sources() {
  return (
    <Panel title="Where these come from">
      <Typography variant="body2"><b>Adoptions.</b> PetFinder.my reports 89,000 so far. We spread them evenly over 18 years, which gives about 412 a month.</Typography>
      <Typography variant="body2"><b>Families who join.</b> Royal Canin's campaign with PetFinder.my counted <Source href="https://vulcanpost.com/727930/pet-adoption-campaign-malaysia-royal-canin-petfinder/">139 adoptions</Source> from November to 28 December 2020, and <Source href="https://www.junipersjournal.com/?p=92699">more than 900</Source> from June 2020 to September 2021. That is roughly 14% to 18% of the usual number, so our middle plan says 15%. These are adoptions, not vouchers used. The low plan, 7%, is close to <Source href="https://capitaloneshopping.com/research/coupon-statistics">an ordinary digital coupon</Source>. The high plan is twice the middle.</Typography>
      <Typography variant="body2"><b>A smaller gift for the family.</b> That campaign gave <Source href="https://vulcanpost.com/727930/pet-adoption-campaign-malaysia-royal-canin-petfinder/">30% off, up to RM50, and a starter pack</Source>. The article mentions nothing for rescuers. We give the family RM10 and move the rest to rescuers, so fewer families may join.</Typography>
      <Typography variant="body2"><b>Running cost.</b> <Source href="https://developers.cloudflare.com/workers/platform/pricing/">US$5 a month</Source> covers 10 million requests, far more than this needs. <Source href="https://developers.cloudflare.com/email-service/platform/pricing/">Emails</Source> cost US$0.35 per 1,000, and one <Source href="https://respond.io/blog/whatsapp-api-pricing-malaysia">WhatsApp question</Source> RM0.0564. We assume RM4 to the dollar and RM0.50 per bank transfer, and send money only once a rescuer has RM10.</Typography>
      <Typography variant="body2"><b>Insurance.</b> Waggel in the UK <Source href="https://www.waggel.co.uk/waggel-ambassador-programme">pays shelters £25 per policy</Source>. In Malaysia, one cat plan costs RM290 a year and <Source href="https://ringgitplus.com/en/blog/insurance/etiqa-petotum-officially-introduce-insurance-for-pets-pawer-insurance.html">25% goes to intermediaries</Source>. A licensed partner would have to run this part.</Typography>
      <Typography variant="body2"><b>Leaving and prices.</b> Guesses, until a brand runs a pilot.</Typography>
      <Typography variant="h3" component="h3">What is simulated on this site</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>All pets, families and rescuers are made up. No brand has signed up, no voucher is real and no money moves. The shop's sign-in, the messages and the bank transfers are simulated. The free replacements for a brand are a contract term, and this demo does not act them out. The model is real. It was trained on PetFinder.my's Adoption Prediction data, and a test checks that it gives the same answers here as in our notebook.</Typography>
    </Panel>
  )
}
