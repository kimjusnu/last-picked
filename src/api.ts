import type { Kind } from '../shared/rules.ts'

export type Pet = { id: string; name: string; rescuer: string; traits: Record<string, number>; chance: number; weight: number; status: 'listed' | 'adopted' | 'returned'; token: string | null; confirmed: number; seen: number; doubted: number; crowd: number }
export type Status = 'pending' | 'waiting' | 'doubted' | 'held' | 'paid' | 'cancelled' | 'lapsed'
export type Use = { id: string; pet: string; rescuer: string; month: number; kind: Kind; spend: number; fee: number; off: number; status: Status; share: number; visitor: boolean }
export type VoucherView = { month: number; kind: Kind; next: number; places: boolean; uses: Use[] }
export type Visitor = VoucherView & { picks: string[]; checked: string[] }
export type State = { month: number; closing: boolean; budget: number; region: { promise: number; expected: number }; pets: Pet[]; uses: Use[]; visitor: Visitor }
export type Link = VoucherView & { name: string; rescuer: string; traits: Record<string, number>; confirmed: boolean; returned: boolean; asking: boolean; cameBack: boolean; capped: boolean; doubt: number }
export type Payer = 'self' | 'customer' | 'rescuer'
export type Action = 'confirm' | 'use' | 'home'

const KEY = 'last-picked-demo-4'
const sandbox = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }

async function call<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`/api/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-sandbox': sandbox(), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Check your internet and try again') })
  const data = (await r.json().catch(() => ({ error: 'The server did not answer properly' }))) as T & { error?: string }
  if (!r.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong'), { status: r.status })
  return data
}

export async function start(fresh = false): Promise<State> {
  if (!fresh && sandbox()) {
    try { return await call<State>('state') } catch (e) { if ((e as { status?: number }).status !== 401) throw e }
  }
  const { id } = await call<{ id: string }>('sandbox', { ready: true })
  try { localStorage.setItem(KEY, id) } catch { throw new Error('This demo needs browser storage to be switched on') }
  return call<State>('state')
}
export const post = (path: string, body: unknown = {}) => call<State>(path, body)
export const link = (token: string, action?: Action, body: unknown = {}) => (action ? call<Link>(`link/${token}/${action}`, body) : call<Link>(`link/${token}`))
