import { Box, Paper, Stack, Typography } from '@mui/material'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { amber, amberSoft, green, greenSoft, muted, red, redSoft } from '../theme.ts'

export const rm = (sen: number, digits = 2) => `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`

export function Panel({ title, note, children, action }: { title: string; note?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Paper component="section" aria-label={title} sx={{ p: 2.5, borderRadius: '18px', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
        <Box><Typography variant="h2" component="h2">{title}</Typography>{note && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{note}</Typography>}</Box>{action}
      </Stack>
      {children}
    </Paper>
  )
}

const TONES = { wait: [amber, amberSoft], good: [green, greenSoft], bad: [red, redSoft], plain: [muted, 'rgba(10,10,10,.05)'] } as const
export const Tag = ({ tone = 'plain', children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <Box component="span" sx={{ color: TONES[tone][0], bgcolor: TONES[tone][1], borderRadius: 99, px: 1.1, py: 0.3, fontSize: '.8125rem', fontWeight: 500, whiteSpace: 'nowrap' }}>{children}</Box>
)

/** A figure that flashes when it changes, so the eye finds what a click just did. Give it a new key when it starts to count something else. */
export function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'wait' | 'good' }) {
  const last = useRef(value); const [hot, setHot] = useState(false)
  useEffect(() => {
    if (last.current === value) return
    last.current = value; setHot(true)
    const t = setTimeout(() => setHot(false), 1400); return () => clearTimeout(t)
  }, [value])
  return (
    <Box sx={{ borderRadius: '10px', px: 1.5, py: 1.25, bgcolor: hot ? (tone === 'good' ? greenSoft : amberSoft) : 'rgba(10,10,10,.03)', transition: 'background-color 500ms', minWidth: 0 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography aria-live="polite" sx={{ fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-.03em', lineHeight: 1.25, transform: hot ? 'scale(1.06)' : 'none', transformOrigin: 'left', transition: 'transform 260ms cubic-bezier(.22,1,.36,1)' }}>{value}</Typography>
      {note && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{note}</Typography>}
    </Box>
  )
}
