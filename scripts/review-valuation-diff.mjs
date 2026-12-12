// Use two builds from the same evidence snapshot and BUILD_DATE.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [beforePath, afterPath] = process.argv.slice(2)
assert(beforePath && afterPath, 'Usage: node scripts/review-valuation-diff.mjs before.json after.json')
const load = path => JSON.parse(readFileSync(path, 'utf8'))
const before = load(beforePath)
const after = load(afterPath)
assert.equal(before.built, after.built, 'Freeze BUILD_DATE in both builds')
const ids = dataset => dataset.cards.map(card => card.id).sort()
assert.deepEqual(ids(before), ids(after), 'Dossier corpus changed')
const previous = new Map(before.cards.map(card => [card.id, card]))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const changes = (a, b, path = '') => {
  if (same(a, b)) return []
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(key => changes(a[key], b[key], path ? `${path}.${key}` : key))
  }
  return [{ path, before: a ?? null, after: b ?? null }]
}
const cards = after.cards.map(card => {
  const old = previous.get(card.id)
  assert(same(old.comp_summary, card.comp_summary), `${card.id}: sale summary changed`)
  assert(same(old.media, card.media), `${card.id}: media attachments changed`)
  return { id: card.id, changes: changes(old.computed, card.computed) }
})
const coverage = data => ({
  dossiers: data.cards.length,
  sale_summaries: data.cards.filter(card => card.comp_summary).length,
  estimates: data.cards.filter(card => card.computed.estimate.value != null).length,
  non_stale_estimates: data.cards.filter(card => card.computed.estimate.value != null && !card.computed.estimate.stale).length,
  any_media: data.cards.filter(card => card.media.length).length,
  exact_media: data.cards.filter(card => card.media.some(photo => photo.match === 'exact_reference')).length,
})
const counts = {}
for (const card of cards) for (const change of card.changes) counts[change.path] = (counts[change.path] ?? 0) + 1
console.log(JSON.stringify({
  as_of: before.built, before: coverage(before), after: coverage(after), changed_fields: counts, cards,
}))
