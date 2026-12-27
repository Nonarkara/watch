import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pack, unpack, unit, rank, notAWatch, REVISION } from '../src/lib/identify-shared.ts'
import { keepOrSell, line, listPrice, searchCards } from '../src/lib/verdict.ts'

// the index must cover every watch, built with the model the page runs
const index = JSON.parse(readFileSync(new URL('../public/data/identify.json', import.meta.url), 'utf8'))
const { cards } = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'))
assert.equal(index.revision, REVISION)
assert.deepEqual(index.cards.map((r) => r[0]).sort(), cards.map((c) => c.id).sort(), 'run npm run data:identify')

const v = unit([0.3, -0.5, 0.8])
unpack(pack(v)).forEach((x, i) => assert(Math.abs(x - v[i]) < 0.01, 'pack must round-trip'))
const a = Float32Array.from([1, 0]), b = Float32Array.from([0, 1])
const ranked = rank(a, [{ id: 'far', family: 'x', text: b }, { id: 'near', family: 'y', text: a }])
assert.deepEqual(ranked.map((f) => f.family), ['y', 'x'])
assert.equal(notAWatch(a, { watch: a, other: [b] }), false)
assert.equal(notAWatch(b, { watch: a, other: [b] }), true)

// no evidence, no verdict
const card = (estimate, premium) => ({ computed: { estimate: { n: 0, value: null, ...estimate }, premium: { value: null, ...premium } } })
assert.equal(keepOrSell(card({})).lean, 'none')
assert.equal(keepOrSell(card({ n: 2 })).lean, 'none')
assert.equal(keepOrSell(card({ n: 5, value: 100, stale: true }, { value: 40 })).lean, 'none')
assert.equal(keepOrSell(card({ n: 5, value: 100 })).lean, 'none')
assert.equal(keepOrSell(card({ n: 5, value: 100 }, { value: 40 })).lean, 'sell')
assert.equal(keepOrSell(card({ n: 5, value: 100 }, { value: -20 })).lean, 'keep')
const stale = keepOrSell(card({ n: 5, value: 100 }, { value: 40, vs: '2018 retail', stale_baseline: true })).why
assert.equal(stale, 'The middle of 5 recorded sales is 40% above the 2018 list price. Today’s list price is not on record.')
for (const c of cards) {
  if (c.computed.estimate.value == null) assert.equal(keepOrSell(c).lean, 'none', c.id)
  // a list price is only ever the sourced history row, never the unsourced "current" figure
  const row = listPrice(c)
  if (row) assert(row.source_url && row.effective_year && c.retail.msrp_history.includes(row), c.id)
}
// every watch must be safe to draw and to search, including those with no collection
for (const c of cards) {
  assert.equal(typeof line(c), 'string', c.id)
  assert(searchCards(cards, c.identity.reference).includes(c), `${c.id} must be findable by its own reference`)
}
assert(!searchCards(cards, 'null').length, 'a missing field must not be searchable as "null"')
const names = (q) => searchCards(cards, q).map((c) => c.identity.brand)
for (const [q, brand] of [['glashutte', 'Glashütte Original'], ['gronefeld', 'Grönefeld'], ['a lange sohne', 'A. Lange & Söhne'], ['nomos glashutte', 'Nomos Glashütte']])
  assert(names(q).includes(brand), q)
assert.deepEqual(searchCards(cards, '  '), [])
console.log('✓ identifier index, ranking and keep/sell rules')
