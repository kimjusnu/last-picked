import { Alert, Box, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { useEffect, useState, type ReactNode } from 'react'
import type { Bundle } from '../shared/model.ts'
import { AdopterPage } from './pages/AdopterPage.tsx'
import { Fair } from './pages/Fair.tsx'
import { Live } from './pages/Live.tsx'
import { Numbers } from './pages/Numbers.tsx'
import { PromisePage } from './pages/Promise.tsx'
import { ring } from './theme.ts'

const PAGES = {
  live: ['Try it', 'A fairer share for rescuing the pets picked last.', "Pet brands pay to win new customers, and an adopted pet's family is often one. Here part of that money goes to the rescuers, and a pet that is hard to home counts for more. Press “Use voucher” and follow the money."],
  fair: ['Fair share', 'With a flat amount, kittens bring the most.', 'So we weigh each home by how hard that pet is to place. Compare the two ways on real listings.'],
  promise: ['Safe promise', 'Promise a brand only what we can deliver.', 'A brand that gets fewer customers than it was promised does not come back. So we forecast the month, then guarantee less than we expect.'],
  numbers: ['Numbers', 'Steady money that no donor has to give.', 'Here is every assumption behind our estimate. Change any of them.'],
} as const
type Page = keyof typeof PAGES
const hash = () => location.hash.replace(/^#\/?/, '')

function WithModel({ children }: { children: (b: Bundle) => ReactNode }) {
  const [b, setB] = useState<Bundle>(); const [failed, setFailed] = useState(false)
  useEffect(() => { import('../shared/model.json').then((m) => setB(m.default as unknown as Bundle), () => setFailed(true)) }, [])
  if (failed) return <Alert severity="error" action={<Button onClick={() => location.reload()}>Reload</Button>}>The model did not load.</Alert>
  return b ? children(b) : <LinearProgress aria-label="Loading the model" />
}

export function App() {
  const [at, setAt] = useState(hash)
  useEffect(() => { const f = () => { setAt(hash()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (at.startsWith('a/')) return <AdopterPage token={at.slice(2)} />
  const page: Page = at in PAGES ? (at as Page) : 'live'; const [, title, lead] = PAGES[page]
  return (
    <Box sx={{ maxWidth: 1180, mx: 'auto', px: { xs: 2, md: 3 }, pb: 8 }}>
      <Stack component="header" direction="row" sx={{ py: 2, gap: 1.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Typography component="a" href="#/live" sx={{ fontWeight: 650, letterSpacing: '-.02em', color: 'inherit', textDecoration: 'none' }}>Last Picked</Typography>
        <Stack component="nav" direction="row" aria-label="Pages" sx={{ gap: 0.25, p: '3px', borderRadius: 99, bgcolor: 'rgba(10,10,10,.05)' }}>
          {(Object.keys(PAGES) as Page[]).map((k) => <Box key={k} component="a" href={`#/${k}`} aria-current={k === page ? 'page' : undefined} sx={{ px: { xs: 1.25, sm: 1.75 }, py: 0.9, borderRadius: 99, fontSize: '.8125rem', fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap', color: k === page ? '#0A0A0A' : '#5f5f5f', bgcolor: k === page ? '#fff' : 'transparent', boxShadow: k === page ? ring : 'none', '&:focus-visible': { outline: '2px solid #0A0A0A' } }}>{PAGES[k][0]}</Box>)}
        </Stack>
      </Stack>
      <Box component="main">
        <Box sx={{ pt: { xs: 3, md: 5 }, pb: { xs: 3, md: 4 }, maxWidth: 720 }}><Typography variant="h1">{title}</Typography><Typography sx={{ color: 'text.secondary', mt: 1.5, fontSize: '1.0625rem', maxWidth: '58ch' }}>{lead}</Typography></Box>
        {page === 'live' && <Live />}{page === 'fair' && <WithModel>{(b) => <Fair bundle={b} />}</WithModel>}{page === 'promise' && <WithModel>{(b) => <PromisePage bundle={b} />}</WithModel>}{page === 'numbers' && <WithModel>{(b) => <Numbers bundle={b} />}</WithModel>}
      </Box>
      <Typography component="footer" variant="body2" sx={{ color: 'text.secondary', mt: 5 }}>A working demo. Pets, families and payments are made up. The model is real.</Typography>
    </Box>
  )
}
