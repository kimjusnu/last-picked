import { Box } from '@mui/material'

type Looks = { Type?: number; Color1?: number; FurLength?: number; Age?: number }

const COATS: Record<number, [coat: string, shade: string]> = {
  1: ['#4a4648', '#322f31'], 2: ['#a9764c', '#855736'], 3: ['#e2a04a', '#c27f2c'], 4: ['#efcf7a', '#d3ae52'], 5: ['#f2dfc3', '#d9bf9a'], 6: ['#a7abb2', '#858a93'], 7: ['#ffffff', '#d9d9d9'],
}

/** A drawing made from the pet's own traits: species, coat colour, fur length and age. No photo is used. */
export function PetFace({ traits, size = 88 }: { traits: Looks; size?: number }) {
  const [coat, shade] = COATS[traits.Color1 ?? 2] ?? COATS[2]
  const dog = traits.Type === 1
  const eye = (traits.Age ?? 0) < 6 ? 5.4 : 4.2
  return (
    <Box component="svg" viewBox="0 0 96 96" aria-hidden sx={{ width: size, height: size, flexShrink: 0, borderRadius: '22%', bgcolor: dog ? '#E8EEF5' : '#F6ECE3', display: 'block' }}>
      {dog ? <path d="M27 28C13 27 9 45 14 58c3 7 11 6 13-1zM69 28c14-1 18 17 13 30-3 7-11 6-13-1z" fill={shade} /> : <path d="M22 45 24 16c.3-3 3-3.600 5-1.600L45 29zM74 45 72 16c-.3-3-3-3.600-5-1.600L51 29z" fill={shade} />}
      {(traits.FurLength ?? 1) > 1 && <path d="M20 58 10 66l12 1-5 9 13-4zM76 58l10 8-12 1 5 9-13-4z" fill={shade} />}
      <path d={dog ? 'M48 20c17 0 25 11 25 27 0 19-9 33-25 33S23 66 23 47c0-16 8-27 25-27z' : 'M48 25c18 0 29 11 29 27S65 80 48 80 19 68 19 52s11-27 29-27z'} fill={coat} />
      <ellipse cx="48" cy={dog ? 63 : 62} rx={dog ? 14 : 11} ry={dog ? 12 : 8} fill="#fff" opacity=".88" />
      {[37, 59].map((x) => <g key={x}><circle cx={x} cy="47" r={eye + 1.6} fill="#fff" /><circle cx={x} cy="47" r={eye} fill="#1d1b1f" /><circle cx={x + 1.6} cy="45.300" r="1.500" fill="#fff" /></g>)}
      <ellipse cx="48" cy="57.500" rx={dog ? 5 : 3.200} ry={dog ? 3.600 : 2.300} fill={dog ? '#1d1b1f' : '#d9827d'} />
      <path d="M48 61v3.500M48 64.500c-2 3.200-6 3.200-7.500.8M48 64.500c2 3.200 6 3.200 7.500.8" fill="none" stroke="#1d1b1f" strokeWidth="1.700" strokeLinecap="round" />
      {!dog && <path d="M27 60 12 57M27 64l-14 3M69 60l15-3M69 64l14 3" stroke={shade} strokeWidth="1.500" strokeLinecap="round" />}
    </Box>
  )
}
