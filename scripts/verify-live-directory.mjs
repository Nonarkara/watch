// Verify that a completed unattended run reached the reader, not merely that
// a cron exists. Once daily in the existing production workflow, no writes.
import assert from 'node:assert/strict'
import { isUsableSnapshot } from '../src/lib/live-trends.ts'

const base = process.argv[2] ?? 'https://watch.nonarkara.org/'
async function read(path) {
  const url = new URL(path, base)
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  assert(response.ok, `${url.pathname}: HTTP ${response.status}`)
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/i, `${url.pathname}: not JSON`)
  return response.json()
}

const [health, snapshot, register] = await Promise.all([
  read('/live/health.json'), read('/live/market_trends.json'), read('/data.json'),
])
assert.equal(health.status, 'ok', 'attention collector health')
assert(isUsableSnapshot(snapshot), 'published attention snapshot invalid')
const built = Date.parse(snapshot.built_at)
const now = Date.now()
assert(built <= now + 60_000 && now - built <= 36 * 3_600_000, 'published attention is not fresh')
assert(Date.parse(health.last_ok) >= built, 'health never recorded a completed run for the published snapshot')
assert.equal(register.count, register.cards.length, 'register count mismatch')
const ids = new Set(register.cards.map(card => card.id))
assert.equal(ids.size, register.count, 'duplicate register ID')
const observed = new Set()
for (const row of snapshot.trending) {
  assert(ids.has(row.card_id), `attention row references absent dossier: ${row.card_id}`)
  assert(!observed.has(row.card_id), `attention row repeats dossier: ${row.card_id}`)
  observed.add(row.card_id)
}
console.log(`Directory OK: ${register.count} dossiers (build ${register.built}); attention ${snapshot.count}/${snapshot.trending.length}, collected ${snapshot.built_at}, last completed ${health.last_ok}.`)
