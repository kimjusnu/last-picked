import { Alert, Box, Button, LinearProgress } from '@mui/material'
import { useEffect, useState } from 'react'
import { link, type Link } from '../api.ts'
import { Adopter } from '../ui/Adopter.tsx'
import { Panel } from '../ui/parts.tsx'
import { PetFace } from '../ui/PetFace.tsx'

export function AdopterPage({ token }: { token: string }) {
  const [view, setView] = useState<Link>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const run = async (job: () => Promise<Link>) => { setBusy(true); setError(''); try { setView(await job()) } catch (e) { setError((e as Error).message) } finally { setBusy(false) } }
  useEffect(() => { void run(() => link(token)) }, [token])
  return (
    <Box component="main" sx={{ maxWidth: 440, mx: 'auto', p: 2, pt: { xs: 3, sm: 8 }, display: 'grid', gap: 2 }}>
      {error && <Alert severity="warning" action={!view && <Button onClick={() => void run(() => link(token))}>Try again</Button>}>{error}</Alert>}
      {view ? <Panel title={view.name} note={`Taken in by ${view.rescuer}`} action={<PetFace traits={view.traits} size={64} />}><Adopter key={view.kind} link={view} busy={busy} onAct={(a, b) => void run(() => link(token, a, b))} /></Panel> : !error && <LinearProgress aria-label="Loading" />}
    </Box>
  )
}
