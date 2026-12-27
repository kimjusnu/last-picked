import { PLANS, yearly, inRinggit } from '../shared/yearly.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import json from '../shared/model.json' with { type: 'json' }
import { chanceOfHome, shareWeight, type Bundle } from '../shared/model.ts'
import { listed, petFromInput, reasons, typicalPet } from '../shared/pets.ts'
import { SAMPLE_PETS } from '../server/samples.ts'
import { FIRST_PET } from '../src/ui/petChoices.ts'
import { forecast, safeUses, type Region, type State } from '../shared/promise.ts'

const b = json as unknown as Bundle

test('gives the same chances as scikit-learn in the notebook', () => {
  assert.equal(b.tests.pets.length, 20)
  b.tests.pets.forEach((pet, i) => assert.ok(Math.abs(chanceOfHome(b, pet) - b.tests.chances[i]) < 1e-4, `pet ${i}`))
})
test('gives the same forecasts and guarantees as the notebook', () => {
  assert.equal(b.tests.months.length, 24)
  for (const c of b.tests.months) {
    const [kind, state] = c.unit.split(', ')
    const region: Region = { type: kind === 'Dogs' ? 1 : 2, state: state as State, waiting: c.waiting, arrivals: c.arrivals, week: c.week, usualArrivals: c.usual, young: c.young }
    const f = forecast(b, region)
    for (const [got, want] of [[f.mean, c.mean], [f.low, c.low], [f.high, c.high], [f.safeMean, c.safe_mean], [f.safeSd, c.safe_sd]]) assert.ok(Math.abs(got - want) < 0.02, `${c.unit}: ${got} vs ${want}`)
    assert.equal(f.unusual, c.unusual, c.unit)
    assert.equal(safeUses(f, c.homes, c.uses).homes, c.promise, c.unit)
  }
})
test('a grown mixed-breed dog counts for more than a kitten, and never above the cap', () => {
  const dog = shareWeight(b, chanceOfHome(b, petFromInput({ Type: 1, Age: 48 })))
  const kitten = shareWeight(b, chanceOfHome(b, petFromInput({ Type: 2, Age: 2 })))
  assert.ok(dog > kitten * 1.3, `${dog} vs ${kitten}`)
  assert.ok(shareWeight(b, 0) <= b.share.cap)
})
test('nothing a rescuer types about the listing can change a weight', () => {
  const pet = typicalPet(1)
  assert.equal(chanceOfHome(b, pet), chanceOfHome(b, { ...pet, PhotoAmt: 0, DescLength: 0, Fee: 500, HasName: 0, VideoAmt: 3, Vaccinated: 2, Sterilized: 1, Dewormed: 3, Quantity: 5 }))
})
test('refuses impossible pets', () => {
  for (const bad of [{ Type: 3 }, { Type: 1, Age: -1 }, { Type: 1, Age: 'old' }, { Type: 1, State: 1 }, { Type: 1, Color1: 9 }]) assert.throws(() => petFromInput(bad), JSON.stringify(bad))
})
test('explains a weight in words', () => assert.ok(reasons(b, petFromInput({ Type: 1, Age: 48 })).some((r) => r.text === '4 years old')))

test('the three plans raise what the notebook and the write-up say', () => {
  assert.deepEqual((['Low', 'Middle', 'High'] as const).map((k) => Math.round(yearly(PLANS[k]).raised)), [6857, 28574, 89402])
})

test('the two shares on the Numbers page add up to the amount raised', () => {
  assert.deepEqual((['Low', 'Middle', 'High'] as const).map((k) => inRinggit(yearly(PLANS[k]).raised)), [
    { raised: 6857, rescuers: 5143, petfinder: 1714 }, { raised: 28574, rescuers: 21431, petfinder: 7143 }, { raised: 89402, rescuers: 67052, petfinder: 22350 },
  ])
})

test('the form asks for every trait the model uses, except extra breeds and colours', () => {
  const asked = [...Object.keys(FIRST_PET), 'Breed2', 'Color2', 'Color3', 'PureBreed']
  for (const species of Object.values(b.share.species)) assert.deepEqual(Object.keys(species.steps).filter((k) => !asked.includes(k)), [])
})

test('Bruno is male everywhere, as the film and the page call him, and a family can check it', () => {
  const sample = petFromInput(SAMPLE_PETS.find((p) => p.name === 'Bruno')!.traits), form = petFromInput(FIRST_PET)
  assert.deepEqual(sample, form)
  assert.equal(sample.Gender, 1)
  assert.equal(shareWeight(b, chanceOfHome(b, sample)).toFixed(2), '1.55')
  assert.match(listed(sample), /\bmale\b/)
})
