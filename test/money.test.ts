import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHECK_ABOVE, RESCUER_PART, settle, VOUCHERS, WAIT_MONTHS } from '../shared/rules.ts'
import { PLANS, yearly, yearOf } from '../shared/yearly.ts'
import { handle, LAST_MONTH, NEW_A_DAY, NEW_A_MINUTE, VISITOR_A_DAY } from '../server/api.ts'
import { openLocal } from '../server/sqlite.ts'
import worker from '../server/worker.ts'
import type { Link, State } from '../src/api.ts'

const SHOP = { spend: 60, payer: 'self' }

async function demo(ready = false) {
  const db = openLocal(); let sandbox = ''
  const send = async (path: string, body?: unknown) => {
    const r = await handle(new Request(`http://x/api/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-sandbox': sandbox }, body: body === undefined ? undefined : JSON.stringify(body) }), db)
    return { status: r.status, data: (await r.json()) as unknown }
  }
  sandbox = ((await send('sandbox', { ready })).data as { id: string }).id
  const status = async (path: string, body?: unknown) => (await send(path, body)).status
  const state = async (path = 'state', body?: unknown) => (await send(path, body)).data as State
  const link = async (token: string) => (await send(`link/${token}`)).data as Link
  const adopt = async (name: string) => {
    const id = (await state()).pets.find((p) => p.name === name && p.status === 'listed')!.id
    return (await state(`pets/${id}/adopted`, {})).pets.find((p) => p.id === id)!.token!
  }
  const shop = async (token: string, body: object = SHOP) => { await send(`link/${token}/confirm`, {}); return status(`link/${token}/use`, body) }
  const next = () => state('advance', {})
  /** 30 days pass, then the answer time, then the payout. */
  const wholeMonth = async () => { await next(); return next() }
  const answer = (token: string, home: boolean, more: object = {}) => status(`link/${token}/home`, { home, payer: 'self', ...more })
  const visit = (pet: string, body: object = SHOP) => status('visitor', { pet, ...body })
  const judge = (pet: string, right: unknown) => status(`pets/${pet}/judged`, { right })
  const named = async (name: string) => (await state()).pets.find((p) => p.name === name)!
  return { status, state, link, adopt, shop, next, wholeMonth, answer, visit, judge, named }
}
const total = (xs: number[]) => xs.reduce((a, x) => a + x, 0)

test('rescuers together never get more than 75% of what was collected', () => {
  for (let k = 0; k < 300; k++) {
    const uses = Array.from({ length: 1 + (k % 9) }, (_, i) => ({ id: `${i}`, fee: i % 2 ? 300 : 1500, weight: 0.7 + ((k * 7 + i * 13) % 23) / 10 }))
    const fund = total(uses.map((u) => u.fee)) * 0.75
    const paid = total([...settle(uses).values()])
    assert.ok(paid <= fund && paid > fund - uses.length - 1, `${paid} of ${fund}`)
  }
  assert.equal(settle([]).size, 0)
})
test('the share we show is the share we pay when every family confirms', async () => {
  const d = await demo(); await d.state('budget', { homes: 9 }); const tokens = [await d.adopt('Bruno'), await d.adopt('Mochi'), await d.adopt('Kopi')]
  for (const t of tokens) assert.equal(await d.shop(t), 200)
  await d.next(); for (const t of tokens) assert.equal(await d.answer(t, true), 200)
  const shown = (await d.state()).uses, after = (await d.next()).uses
  assert.equal(after.length, 3); for (const u of after) assert.deepEqual([u.status, u.share], ['paid', shown.find((x) => x.id === u.id)!.share])
})
test('with some families silent the paid share stays close to the one we showed', async () => {
  const d = await demo(true); const first = await d.state(); const [bruno, mochi] = ['Bruno', 'Mochi'].map((n) => first.pets.find((p) => p.name === n)!)
  const offer = await d.link(bruno.token!)
  for (const p of [bruno, mochi]) await d.shop(p.token!)
  await d.next(); for (const p of [bruno, mochi]) await d.answer(p.token!, true)
  const after = (await d.next()).uses.filter((u) => u.month === 1); const mine = (id: string) => after.find((u) => u.pet === id)!
  assert.ok(after.some((u) => u.status === 'waiting')); assert.ok(mine(bruno.id).share > mine(mochi.id).share * 1.3)
  assert.ok(Math.abs(offer.next / mine(bruno.id).share - 1) < 0.05, `${offer.next} then ${mine(bruno.id).share}`)
})
test('a yes from the first day does not count, and a late one moves the money to the next pool', async () => {
  const d = await demo(true); const bruno = (await d.state()).pets.find((p) => p.name === 'Bruno')!
  await d.shop(bruno.token!); await d.answer(bruno.token!, true)
  const mine = (s: State) => s.uses.find((u) => u.pet === bruno.id && u.month === 1)!
  assert.equal(mine(await d.wholeMonth()).status, 'waiting'); assert.equal((await d.link(bruno.token!)).asking, true)
  await d.answer(bruno.token!, true); assert.equal(mine(await d.state()).status, 'pending'); assert.equal((await d.link(bruno.token!)).asking, false)
  const s = mine(await d.wholeMonth()); assert.equal(s.status, 'paid'); assert.ok(s.share > 0)
})
test('the next voucher opens only after the family has answered, so nobody can skip the question about the listing', async () => {
  const d = await demo(true); const bruno = (await d.state()).pets.find((p) => p.name === 'Bruno')!; const food = { spend: 30, payer: 'self' }
  await d.shop(bruno.token!); await d.next(); assert.equal(await d.shop(bruno.token!, food), 409); assert.equal(await d.answer(bruno.token!, true), 200); assert.equal(await d.shop(bruno.token!, food), 200)
  const s = await d.next(); assert.equal(s.uses.find((u) => u.pet === bruno.id && u.month === 1)!.status, 'paid')
  await d.next(); assert.equal(await d.shop(bruno.token!, food), 200, 'one answer is enough')
  const late = await demo(true); const t = (await late.state()).pets.find((p) => p.name === 'Bruno')!.token!; await late.shop(t); for (let i = 0; i <= WAIT_MONTHS; i++) await late.wholeMonth()
  assert.equal((await late.link(t)).uses[0].status, 'lapsed'); assert.equal(await late.shop(t, food), 409, 'waiting until it lapses is no way around it')
})
test('only the account that used the voucher can answer, not the rescuer who gains from a yes', async () => {
  const d = await demo(true); const bruno = (await d.state()).pets.find((p) => p.name === 'Bruno')!; await d.shop(bruno.token!); await d.next()
  for (const payer of ['rescuer', 'customer']) for (const home of [true, false]) assert.equal(await d.answer(bruno.token!, home, { payer }), 409, payer)
  assert.equal(await d.answer(bruno.token!, true, { payer: undefined }), 400, 'account unknown'); assert.equal((await d.link(bruno.token!)).asking, true)
  assert.equal(await d.answer(bruno.token!, true), 200); assert.equal((await d.next()).uses.find((u) => u.pet === bruno.id)!.status, 'paid')
})
test('after a listing that was not true, everything for that rescuer waits until a person has checked', async () => {
  const d = await demo(true); const add = async (name: string) => { await d.state('pets', { name, Type: 1, Age: 84 }); return d.adopt(name) }
  const lie = await add('Lie'); await d.shop(lie); await d.next(); await d.answer(lie, true, { asListed: false }); await d.answer(lie, false); const again = await add('Lie with a new name'); await d.next()
  await d.shop(again); await d.next(); await d.answer(again, true); let s = await d.next(); const mine = () => s.uses.filter((u) => u.rescuer === 'Test rescuer' && u.status !== 'cancelled').map((u) => u.status)
  assert.deepEqual(mine(), ['held'], 'far below RM100, but held'); await d.judge((await d.named('Lie')).id, false); s = await d.state(); assert.deepEqual(mine(), ['held'], 'a wrong listing frees nothing')
  s = await d.state('checked', { rescuer: 'Test rescuer' }); assert.deepEqual(mine(), ['paid'])
  const bruno = s.pets.find((p) => p.name === 'Bruno')!; await d.shop(bruno.token!); await d.next(); await d.answer(bruno.token!, true, { asListed: false })
  assert.equal((await d.next()).uses.find((u) => u.pet === bruno.id)!.status, 'doubted', 'also for a rescuer who was checked before')
})
test('a voucher nobody confirms lapses after three months, and nobody is billed for it', async () => {
  const d = await demo(true); const bruno = (await d.state()).pets.find((p) => p.name === 'Bruno')!; await d.shop(bruno.token!)
  const mine = (s: State) => s.uses.find((u) => u.pet === bruno.id)!; let s = await d.wholeMonth()
  for (let i = 0; i < WAIT_MONTHS - 1; i++) s = await d.wholeMonth()
  assert.equal(mine(s).status, 'waiting'); s = await d.wholeMonth(); assert.deepEqual([mine(s).status, mine(s).share], ['lapsed', 0])
})
test('a pet that goes back is never billed, and its new voucher opens only the next month', async () => {
  const d = await demo(); await d.state('budget', { homes: 5 }); const t = await d.adopt('Oyen')
  assert.equal(await d.shop(t), 200); await d.next(); await d.answer(t, false)
  const s = await d.next(); assert.equal(s.uses[0].status, 'cancelled'); assert.equal(await d.status(`link/${t}/use`, SHOP), 409); assert.equal(await d.answer(t, true), 409)
  await d.state(`pets/${s.uses[0].pet}/relist`, {}); const again = await d.adopt('Oyen')
  assert.notEqual(again, t); assert.equal(await d.status(`link/${t}`), 404); assert.equal((await d.link(again)).cameBack, true); assert.equal(await d.shop(again), 409)
  await d.next(); const open = await d.link(again); assert.deepEqual([open.kind, open.cameBack], ['first', false]); assert.equal(await d.shop(again), 200)
})
test('a rescuer gains nothing from a listing that is not true, once the family says so', async () => {
  const earned = async (asListed: boolean) => {
    const d = await demo(true); await d.state('pets', { name: 'Old', Type: 1, Age: 120 }); const t = await d.adopt('Old'); await d.shop(t); await d.next()
    assert.equal(await d.answer(t, true, { asListed }), 200); const s = await d.next(); const pet = s.pets.find((p) => p.name === 'Old')!
    return { d, t, id: pet.id, weight: pet.weight, share: s.uses.find((u) => u.pet === pet.id)!.share, capped: (await d.link(t)).capped }
  }
  const [honest, lied] = [await earned(true), await earned(false)]
  assert.ok(honest.weight > 1.3 && !honest.capped); assert.equal(lied.capped, true); assert.ok(lied.share < honest.share / 1.3)
  await lied.d.answer(lied.t, true, { asListed: true }); assert.equal((await lied.d.state()).pets.find((p) => p.id === lied.id)!.weight, lied.weight, 'a later yes does not bring it back')
  await lied.d.answer(lied.t, false); assert.equal(await lied.d.status(`pets/${lied.id}/relist`, {}), 409, 'a person looks first'); await lied.d.judge(lied.id, false); await lied.d.state(`pets/${lied.id}/relist`, {}); assert.equal((await lied.d.state()).pets.find((p) => p.name === 'Old' && p.status === 'listed')!.weight, lied.weight, 'nor does listing the pet again')
  const d = await demo(); for (const [Type, Age] of [[1, 0], [1, 2], [2, 0], [2, 1]]) { const s = await d.state('pets', { name: `T${Type}${Age}`, Type, Age }); assert.ok(s.pets.find((p) => p.name === `T${Type}${Age}`)!.weight > lied.weight, 'even for the pets that find homes fastest the truth pays more') }
})
test('a person settles a doubt once: a true listing gets its share back, a false one does not', async () => {
  for (const right of [true, false]) {
    const d = await demo(true); const bruno = () => d.named('Bruno'); const { weight: before, token, id } = await bruno(), t = token!
    assert.equal(await d.judge(id, right), 409, 'nobody has doubted it yet')
    await d.shop(t); await d.next(); await d.answer(t, true, { asListed: false }); assert.ok((await bruno()).weight < before); assert.equal((await d.link(t)).doubt, 1)
    assert.equal(await d.judge(id, undefined), 400, 'right or wrong'); assert.equal(await d.status('checked', { rescuer: 'Mei' }), 409, 'looking at the rescuer does not answer it')
    assert.equal(await d.judge(id, right), 200); const settled = (await bruno()).weight; assert.equal(settled === before, right); const { doubt } = await d.link(t)
    await d.answer(t, true, { asListed: false }); assert.equal((await bruno()).weight, settled, 'the same report again changes nothing'); assert.equal((await d.link(t)).doubt, doubt)
    assert.equal((await d.next()).uses.find((u) => u.pet === id)!.status, right ? 'paid' : 'held')
  }
})
test('a doubted voucher waits for the finding, so a late finding costs an honest rescuer nothing', async () => {
  const share = async (doubted: boolean, right = true) => {
    const d = await demo(true); const { id, token } = await d.named('Bruno'); const mine = (s: State) => s.uses.find((u) => u.pet === id)!
    await d.shop(token!); await d.next(); await d.answer(token!, true, { asListed: !doubted }); let s = await d.next()
    if (doubted) { assert.equal(mine(s).status, 'doubted', 'neither billed nor paid'); await d.judge(id, right); await d.state('checked', { rescuer: 'Mei' }); s = await d.wholeMonth() }
    assert.equal(mine(s).status, 'paid'); return mine(s).share
  }
  const honest = await share(false); assert.ok((await share(true)) > honest * 0.9); assert.ok((await share(true, false)) < honest * 0.65)
})
test('each doubted listing needs its own finding', async () => {
  const d = await demo(true); await d.state('budget', { homes: 50 }); const ids: string[] = []
  for (const name of ['One', 'Two']) { await d.state('pets', { name, Type: 1, Age: 84 }); ids.push((await d.named(name)).id); const t = await d.adopt(name); await d.shop(t); await d.next(); await d.answer(t, true, { asListed: false }); await d.next() }
  await d.judge(ids[0], true); const weights = async () => Promise.all(['One', 'Two'].map(async (n) => (await d.named(n)).weight)); const [one, two] = await weights()
  assert.ok(two < one / 1.3, 'the other one still waits'); assert.equal((await d.wholeMonth()).uses.find((u) => u.pet === ids[1])!.status, 'doubted')
  await d.judge(ids[1], true); assert.equal((await weights())[1], one)
})
test('a rescuer whose listing was wrong is no longer a checked one', async () => {
  const d = await demo(true); await d.state('budget', { homes: 50 }); await d.state('checked', { rescuer: 'Test rescuer' })
  await d.state('pets', { name: 'Fake', Type: 1, Age: 120, Health: 3 }); const fake = (await d.named('Fake')).id; assert.ok((await d.state()).visitor.picks.includes(fake))
  await d.state('pets', { name: 'Lie', Type: 1, Age: 84 }); const t = await d.adopt('Lie'); await d.shop(t); await d.next(); await d.answer(t, true, { asListed: false })
  await d.judge((await d.named('Lie')).id, false); let s = await d.state(); assert.ok(!s.visitor.picks.includes(fake)); assert.equal(await d.visit(fake), 409); await d.next()
  const tokens: string[] = []; for (let i = 0; i < 12; i++) { await d.state('pets', { name: `Dog ${i}`, Type: 1, Age: 48 }); const x = await d.adopt(`Dog ${i}`); await d.shop(x); tokens.push(x) }
  await d.next(); for (const x of tokens) await d.answer(x, true); s = await d.next(); const sum = (status: string) => total(s.uses.filter((u) => u.rescuer === 'Test rescuer' && u.status === status).map((u) => u.share))
  assert.ok(sum('paid') === 0 && sum('held') > 0, 'nothing is paid, at any amount'); s = await d.state('checked', { rescuer: 'Test rescuer' }); assert.equal(sum('held'), 0); assert.ok(s.visitor.picks.includes(fake), 'until a person has checked the rescuer')
})
test('after a wrong listing no money reaches that rescuer until a person has checked them', async () => {
  const d = await demo(true); await d.state('budget', { homes: 50 }); await d.state('checked', { rescuer: 'Test rescuer' }); const uses = (s: State) => s.uses.filter((u) => u.rescuer === 'Test rescuer')
  await d.state('pets', { name: 'Fake', Type: 1, Age: 120 }); assert.equal(await d.visit((await d.named('Fake')).id), 200)
  await d.state('pets', { name: 'Rex', Type: 1, Age: 84 }); const t = await d.adopt('Rex'); await d.shop(t); await d.next(); await d.answer(t, true, { asListed: false }); await d.judge((await d.named('Rex')).id, false)
  await d.next(); await d.state('pets', { name: 'Lie2', Type: 1, Age: 84 }); const u = await d.adopt('Lie2'); await d.shop(u); await d.next(); await d.answer(u, true); let s = await d.next()
  assert.equal(uses(s).length, 3); assert.ok(uses(s).every((x) => x.status === 'held'), 'not for another pet, and not for what a visitor bought before')
  s = await d.state('checked', { rescuer: 'Test rescuer' }); assert.ok(uses(s).every((x) => x.status === 'paid'))
})
test('a pet that is listed again can be doubted by its new family', async () => {
  const d = await demo(true); await d.state('budget', { homes: 50 }); await d.state('pets', { name: 'Old', Type: 1, Age: 120 }); const { id, weight } = await d.named('Old'); const t = await d.adopt('Old')
  await d.shop(t); await d.next(); await d.answer(t, true, { asListed: false }); await d.judge(id, true); await d.answer(t, false); await d.next(); await d.state(`pets/${id}/relist`, {})
  const again = await d.adopt('Old'); await d.wholeMonth(); assert.equal(await d.shop(again), 200); await d.next(); await d.answer(again, true, { asListed: false })
  assert.equal((await d.link(again)).doubt, 1); assert.ok((await d.named('Old')).weight < weight / 1.3)
})
test('a place the brand paid a discount for stays taken after a return', async () => {
  const d = await demo(); await d.state('budget', { homes: 1 }); const [a, b] = [await d.adopt('Oyen'), await d.adopt('Kopi')]
  assert.equal(await d.shop(a), 200); await d.answer(a, false); assert.equal(await d.shop(b), 409)
})
test('whatever people do, rescuers never get more than their part of what was billed', async () => {
  let seed = 11; const dice = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let world = 0; world < 6; world++) {
    const d = await demo(world % 2 === 0); await d.state('budget', { homes: 500 }); const tokens: string[] = []; const fixed = new Map<string, number>()
    for (let step = 0; step < 14; step++) {
      if (tokens.length < 14) { await d.state('pets', { name: `P${step}`, Type: 1 + (step % 2), Age: Math.floor(dice() * 90) }); tokens.push(await d.adopt(`P${step}`)) }
      for (const t of tokens) { const x = dice(); if (x < 0.5) await d.shop(t); else if (x < 0.7) await d.answer(t, true); else if (x < 0.76) await d.answer(t, true, { asListed: false }); else if (x < 0.84) await d.answer(t, false) }
      for (const p of (await d.state()).pets) if (p.doubted === 1 && dice() < 0.3) await d.judge(p.id, dice() < 0.5)
      if (dice() < 0.2) await d.status('checked', { rescuer: 'Test rescuer' })
      const pick = (await d.state()).visitor.picks[0]; if (pick) await d.visit(pick)
      const s = await d.next(); if (s.closing) continue
      const billed = s.uses.filter((u) => u.status === 'paid' || u.status === 'held'), part = total(billed.map((u) => u.fee)) * RESCUER_PART, out = total(billed.map((u) => u.share))
      assert.ok(out <= part && out > part - billed.length - step - 1, `world ${world}, step ${step}: ${out} of ${part}`)
      for (const u of billed) { assert.equal(fixed.get(u.id) ?? u.share, u.share, 'a paid share never changes'); fixed.set(u.id, u.share) }
    }
  }
})
test('a visitor shops for a waiting pet and its rescuer is paid without any answer', async () => {
  const d = await demo(true); const s = await d.state(); const { picks } = s.visitor; const chance = (id: string) => s.pets.find((p) => p.id === id)!.chance
  assert.equal(picks.length, 3); const worst = Math.max(...picks.map(chance))
  assert.ok(s.pets.filter((p) => p.status === 'listed' && !picks.includes(p.id)).every((p) => p.chance >= worst), 'the model shows the hardest pets first')
  const offer = s.visitor.next; assert.equal(await d.visit(picks[0]), 200); assert.equal(await d.visit(picks[1]), 409, 'once a month')
  const paid = (await d.wholeMonth()).uses.find((u) => u.visitor)!; assert.deepEqual([paid.pet, paid.status], [picks[0], 'paid']); assert.ok(Math.abs(paid.share - offer) < 60)
  assert.equal((await d.state()).visitor.kind, 'monthly'); assert.equal(await d.visit(picks[1]), 200, 'another pet the next month')
})
test('a visitor cannot take shortcuts either', async () => {
  const d = await demo(true); const s = await d.state(); const [pick] = s.visitor.picks; const home = s.pets.find((p) => p.name === 'Bruno')!.id
  for (const payer of ['rescuer', 'customer']) assert.equal(await d.visit(pick, { spend: 60, payer }), 409, payer)
  assert.equal(await d.visit(home), 409, 'already adopted'); assert.equal(await d.visit('none'), 409); assert.equal(await d.visit((await (await demo()).state()).visitor.picks[0]), 409, 'a pet of another demo')
  assert.equal(await d.visit(pick, { spend: 10, payer: 'self' }), 400); await d.state('budget', { homes: 1 }); assert.equal(await d.visit(pick), 409, 'no places left')
})
test('visitors see only pets of rescuers a person has checked, one for each rescuer', async () => {
  const d = await demo(true); const before = (await d.state()).visitor.picks
  for (const name of ['Fake 1', 'Fake 2', 'Fake 3']) await d.state('pets', { name, Type: 1, Age: 120, Health: 3 })
  let s = await d.state(); const fakes = () => s.pets.filter((p) => p.name.startsWith('Fake')).map((p) => p.id)
  assert.deepEqual(s.visitor.picks, before, 'made-up pets do not push the others out'); assert.equal(await d.visit(fakes()[0]), 409, 'nor can they be reached another way')
  s = await d.state('checked', { rescuer: 'Test rescuer' }); assert.equal(s.visitor.picks.filter((id) => fakes().includes(id)).length, 1, 'one for each rescuer')
  const owners = s.visitor.picks.map((id) => s.pets.find((p) => p.id === id)!.rescuer); assert.equal(new Set(owners).size, owners.length); assert.equal(await d.visit(fakes()[0]), 200)
})
test('the shop account decides who can use a voucher', async () => {
  const d = await demo(true); await d.state('budget', { homes: 50 }); const t = (await d.state()).pets.find((p) => p.name === 'Bruno')!.token!
  for (const payer of ['rescuer', 'customer']) assert.equal(await d.shop(t, { spend: 60, payer }), 409, payer)
  assert.equal(await d.shop(t, { spend: 60 }), 400, 'account unknown'); assert.equal(await d.shop(t), 200); await d.next(); await d.answer(t, true)
  for (const payer of ['rescuer', 'customer']) assert.equal(await d.shop(t, { spend: 60, payer }), 409, `${payer}, second month`)
  assert.equal(await d.shop(t, { spend: 30, payer: 'self' }), 200)
})
test('above RM100 in total the rest waits for a check, also when it comes in slowly', async () => {
  const d = await demo(); await d.state('budget', { homes: 40 }); const sum = (s: State, status: string) => total(s.uses.filter((u) => u.status === status).map((u) => u.share))
  let s = await d.state()
  for (let month = 0; month < 5; month++) {
    const tokens: string[] = []
    for (let i = 0; i < 4; i++) { await d.state('pets', { name: `Dog ${month}${i}`, Type: 1, Age: 48 }); const t = await d.adopt(`Dog ${month}${i}`); assert.equal(await d.shop(t), 200); tokens.push(t) }
    await d.next(); for (const t of tokens) await d.answer(t, true); s = await d.next()
  }
  assert.ok(sum(s, 'paid') <= CHECK_ABOVE && sum(s, 'paid') > CHECK_ABOVE - 2000, `${sum(s, 'paid')}`); assert.ok(sum(s, 'held') > 0)
  const { id, token } = await d.named('Dog 43'); await d.answer(token!, true, { asListed: false }); await d.judge(id, true); assert.equal(sum(await d.state(), 'held'), sum(s, 'held'), 'a right listing does not lift the limit')
  const done = await d.state('checked', { rescuer: 'Test rescuer' }); assert.equal(sum(done, 'held'), 0); assert.equal(sum(done, 'paid'), sum(s, 'paid') + sum(s, 'held'))
})
test('sells no more places than the brand set, which may be more than we guarantee', async () => {
  const d = await demo(); const { region } = await d.state(); assert.ok(region.promise > 0 && region.promise < region.expected, JSON.stringify(region))
  assert.equal(await d.status('budget', { homes: region.expected * 2 }), 200); await d.state('budget', { homes: 1 })
  const [a, b] = [await d.adopt('Kopi'), await d.adopt('Mochi')]; assert.equal(await d.shop(a), 200)
  assert.equal((await d.link(b)).places, false); assert.equal(await d.shop(b), 409); await d.next(); assert.equal((await d.link(b)).places, true)
})
test('refuses shortcuts', async () => {
  const d = await demo(); await d.state('budget', { homes: 3 }); const t = await d.adopt('Kopi')
  assert.equal(await d.status(`link/${t}/use`, SHOP), 409, 'not confirmed')
  for (const spend of [0, 59.99, -5, 'x', 1e9]) assert.equal(await d.shop(t, { spend, payer: 'self' }), 400, `spend ${spend}`)
  assert.equal(await d.shop(t), 200); assert.equal(await d.shop(t), 409, 'twice in a month')
  assert.equal(await d.status('link/none/use', SHOP), 404); assert.equal(await d.status(`link/${t}/home`, { home: 'maybe', payer: 'self' }), 400)
  for (const [path, body] of [['budget', { homes: 0 }], ['budget', { homes: 1001 }], ['pets', { name: '', Type: 1 }], ['pets', { name: 'A', Type: 9 }]] as const) assert.equal(await d.status(path, body), 400, path)
  const id = (await d.state()).pets.find((p) => p.name === 'Kopi')!.id; assert.equal(await d.status(`pets/${id}/adopted`, {}), 409, 'adopted twice')
})
test('a visitor without a demo sees nothing', async () => {
  assert.equal((await handle(new Request('http://x/api/state'), openLocal())).status, 401)
})
test('no spelling of the address gets around the limit on new demos', async () => {
  const db = openLocal(); const env = { DB: db, ASSETS: { fetch: async () => new Response('page') } }
  let n = 0; const start = async (path = 'sandbox') => (await worker.fetch(new Request(`http://x/api/${path}`, { method: 'POST', body: '{}', headers: { 'cf-connecting-ip': `10.0.0.${n++}` } }), env)).status
  for (let i = 0; i < NEW_A_MINUTE; i++) assert.equal(await start(), 201, `${i}`)
  for (const path of ['sandbox', 'sandbox/', 'sandbox/x', '/sandbox', 'sandbox?a=1']) assert.equal(await start(path), 429, path)
  await db.prepare("UPDATE sandboxes SET created = datetime('now', '-61 seconds')").bind().run(); assert.equal(await start(), 201, 'a minute later')
  for (let i = 0; i < NEW_A_DAY; i++) await db.prepare("INSERT INTO sandboxes (id, created) VALUES (?, datetime('now', '-2 hours'))").bind(`old ${i}`).run()
  assert.equal(await start(), 429, 'enough for today'); await db.prepare("UPDATE sandboxes SET created = datetime('now', '-25 hours')").bind().run(); assert.equal(await start(), 201, 'a day later')
})
test('one visitor cannot use up the demos of everyone', async () => {
  const db = openLocal(); const env = { DB: db, ASSETS: { fetch: async () => new Response('page') } }
  const start = async (ip: string) => { await db.prepare("UPDATE sandboxes SET created = datetime('now', '-2 minutes')").bind().run(); return (await worker.fetch(new Request('http://x/api/sandbox', { method: 'POST', body: '{}', headers: { 'cf-connecting-ip': ip } }), env)).status }
  for (let i = 0; i < VISITOR_A_DAY; i++) assert.equal(await start('1.2.3.4'), 201, `${i}`)
  assert.equal(await start('1.2.3.4'), 429); assert.equal(await start('5.6.7.8'), 201, 'others can still start')
  for (let i = 0; i < VISITOR_A_DAY; i++) await start(`2001:db8:1:2::${i}`); assert.equal(await start('2001:db8:1:2:a:b:c:d'), 429, 'one home has many of the long addresses')
  const kept = JSON.stringify((await db.prepare('SELECT * FROM starts').bind().all()).results); assert.ok(!kept.includes('1.2.3.4') && !kept.includes('2001'), 'the address is not kept')
  await db.prepare("UPDATE starts SET day = '2000-01-01'").bind().run(); assert.equal(await start('1.2.3.4'), 201, 'a new day')
})
test('a demo ends after two years', async () => {
  const d = await demo(); let status = 200; for (let i = 0; i < 2 * LAST_MONTH + 2 && status === 200; i++) status = await d.status('advance', {})
  assert.equal(status, 409); assert.equal((await d.state()).month, LAST_MONTH)
})
test('yearly totals match the notebook', () => {
  for (const [k, raised, cost] of [['Low', 6857.43, 38.28], ['Middle', 28574.28, 62.05], ['High', 89402.27, 87.35]] as const) {
    const y = yearly(PLANS[k]); assert.ok(Math.abs(y.raised - raised) < 10, `${k} ${y.raised}`); assert.ok(Math.abs(y.brandCost - cost) < 0.01, `${k} ${y.brandCost}`)
  }
  const { food, policy } = yearly(PLANS.Middle)
  assert.ok(Math.abs(yearOf(food + policy, 1000 / 0.15, 1000).left - 7864.48) < 1); assert.ok(Math.abs(yearOf(food + policy, 1000, 150).left - 975.67) < 1)
  assert.ok(Math.abs(yearly({ ...PLANS.Middle, visitors: 1000 }).visitors - 33527.11) < 1)
  assert.equal(PLANS.Middle.first * 100, VOUCHERS.first.fee); assert.equal(PLANS.Middle.monthly * 100, VOUCHERS.monthly.fee)
})
