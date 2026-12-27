import { createTheme } from '@mui/material/styles'

export const ink = '#0A0A0A', muted = '#666666', ring = '0 0 0 1px rgba(10,10,10,.08)'
export const amber = '#9A5B00', amberSoft = '#FFF1DC', green = '#0B6B3A', greenSoft = '#E3F5EA', red = '#A32A2A', redSoft = '#FCE8E8'
const ease = 'cubic-bezier(.22,1,.36,1)'

export const theme = createTheme({
  palette: { background: { default: '#F5F5F5', paper: '#FCFCFC' }, text: { primary: ink, secondary: muted }, primary: { main: '#201E25' } },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Geist Variable", system-ui, sans-serif', fontSize: 14,
    h1: { fontSize: 'clamp(1.9rem, 4vw, 2.9rem)', fontWeight: 600, letterSpacing: '-.035em', lineHeight: 1.08, textWrap: 'balance' },
    h2: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-.02em', lineHeight: 1.3 },
    h3: { fontSize: '.9375rem', fontWeight: 600, letterSpacing: '-.01em' },
    body1: { fontSize: '.9375rem', lineHeight: 1.55 }, body2: { fontSize: '.8125rem', lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 500, fontSize: '.875rem' },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { fontVariantNumeric: 'tabular-nums' }, '@media (prefers-reduced-motion: reduce)': { '*': { animation: 'none !important', transition: 'none !important' } } } },
    MuiButton: {
      defaultProps: { disableElevation: true, disableRipple: true },
      styleOverrides: {
        root: { borderRadius: 999, minHeight: 38, paddingInline: 16, whiteSpace: 'nowrap', flexShrink: 0, transition: `all 180ms ${ease}`, '&:active': { transform: 'scale(.97)' }, '&.Mui-focusVisible': { outline: `2px solid ${ink}`, outlineOffset: 2 } },
        contained: { background: 'linear-gradient(#323137,#201E25)', color: '#fff', '&:hover': { background: 'linear-gradient(#3d3c43,#29272f)' }, '&.Mui-disabled': { background: 'rgba(10,10,10,.06)', color: '#8a8a8a' } },
        text: { background: 'rgba(10,10,10,.05)', color: ink, '&:hover': { background: 'rgba(10,10,10,.09)' } },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', boxShadow: ring } } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10, background: '#fff' } } },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', border: 0, borderRadius: '999px !important', paddingInline: 14, minHeight: 34, color: muted, '&.Mui-selected': { background: '#fff', color: ink, boxShadow: ring }, '&.Mui-selected:hover': { background: '#fff' } } } },
    MuiToggleButtonGroup: { styleOverrides: { root: { background: 'rgba(10,10,10,.05)', borderRadius: 18, padding: 3, flexWrap: 'wrap', width: 'fit-content', alignSelf: 'flex-start' } } },
  },
})
