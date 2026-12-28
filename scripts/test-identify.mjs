import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pack, unpack, unit, rank, notAWatch, REVISION } from '../src/lib/identify-shared.ts'
import { better, caseOf, fit, funFacts, pocket, purposeOf, QUESTIONS, wearer, widthOf, windOf } from '../src/lib/wearer.ts'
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

// who wears it, and does it fit you: rules over the record, never a guess
const get = (id) => cards.find((c) => c.id === id)
assert.equal(caseOf(get('rolex-126710blro-pepsi')), 'steel')
assert.equal(caseOf(get('rolex-126333')), 'mixed')
assert.equal(caseOf(get('casio-g-shock-dw5600') ?? cards.find((c) => c.identity.case.material === 'resin')), 'resin')
const watch = (o) => ({ ...cards[0], identity: { ...cards[0].identity, name: 'X', collection: null, one_liner: '', ...o } })
assert.equal(purposeOf(watch({ one_liner: 'A steel case with no dive bezel.' })), null, 'a denial is not a purpose')
assert.equal(purposeOf(watch({ one_liner: 'Built on a non-chronograph caliber.' })), null)
assert.equal(caseOf(watch({ case: { material: 'stainless steel (also in rose gold)', diameter_mm: 40 } })), 'steel', 'other versions are not this watch')
assert.equal(windOf(watch({ movement: { type: 'spring drive' } })), 'other')
assert.equal(windOf(get('credor-gc9950')), 'hand')
assert(cards.every((c) => windOf(c) !== 'other'), 'every movement on file is known to wind or not')
const purposes = { dive: ['tudor-pelagos-25600tn', 'seiko-sla023-mm300', 'omega-2531-80', 'tudor-bb58-79030b', 'tudor-bb58-79030n', 'tagheuer-aquaracer-way101a'],
  tough: ['casio-dw-5600', 'casio-mrg-b5000'], pilot: ['oris-big-crown-pointer-date'], null: ['casio-mq-24', 'casio-f-91w', 'citizen-attesa-at8185-71e', 'omega-aqua-terra-150m'] }
for (const [p, ids] of Object.entries(purposes)) for (const id of ids) assert.equal(String(purposeOf(get(id))), p, id)
// a splash-only watch is never called a sports watch, and no answer claims what the record lacks
assert.notEqual(fit(get('casio-mq-24'), { days: 'hard' }).readings[0].fits, 'yes')
// a figure that may be a length is never called a width
assert.equal(widthOf(get('journe-elegante-48')), 40)
for (const id of ['cartier-tank-cintree', 'jlc-reverso-tribute-duoface', 'richardmille-rm011'])
  assert(widthOf(get(id)) === null && fit(get(id), { wrist: 'small' }).readings[0].fits === 'unknown', id)
assert.deepEqual(cards.filter(pocket).map((c) => c.id), ['louis-richard-triple-detent-tourbillon'])
const blank = watch({ case: { material: 'tantalum', diameter_mm: null }, movement: { type: 'electromechanical' } })
assert.deepEqual(fit(blank, { wrist: 'mid', days: 'hard', care: 'none' }).readings.map((r) => r.fits), ['unknown', 'unknown', 'unknown'], 'a silent record says it cannot tell')
for (const c of cards) {
  assert(wearer(c).title, c.id)
  const text = [...funFacts(c, cards), ...wearer(c).lines].join(' ')
  assert(!/undefined|NaN|null|Infinity|\b1 years|dearest|maker stated/.test(text), `${c.id}: ${text}`)
  assert(wearer(c).lines.length, c.id)
  // recount the age claim the slow way
  const age = funFacts(c, cards).find((t) => t.startsWith('It dates from')), older = cards.filter((o) => (o.identity.produced.start_year || 9999) < c.identity.produced.start_year).length
  if (age) assert(age.includes(older ? `Only ${older} of` : 'No watch in our register'), `${c.id}: ${older} older, says "${age}"`)
}
const sets = QUESTIONS.reduce((all, q) => all.flatMap((a) => q.options.map(([v]) => ({ ...a, [q.id]: v }))), [{}])
assert.equal(sets.length, 36)
for (const a of sets) for (const c of cards) {
  const { title, readings } = fit(c, a), no = readings.filter((r) => r.fits === 'no').length
  assert.equal(readings.length, 4)
  if (title === 'Yes, with one catch') assert(no === 1 && readings.filter((r) => r.fits === 'yes').length > 1, c.id)
  assert(no ? !/^It (suits|could)/.test(title) : !/not yours|catch/.test(title), `${c.id} ${title}`)
}
for (const a of sets) for (const c of better(cards[0], cards, a))
  assert(c.id !== cards[0].id && !fit(c, a).readings.some((r) => r.fits === 'no'))
console.log('✓ identifier index, ranking and keep/sell rules')
