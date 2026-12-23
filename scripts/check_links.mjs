// Which cited pages no longer load? Writes data/shared/dead_links.json, which the
// build uses to label those sources on the dossier. Only a definite "not there"
// counts (404, 410, unknown host); blocks and rate limits say nothing.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const ROOT = new URL('..', import.meta.url).pathname
const urls = new Set()
for (const f of readdirSync(ROOT + 'data/cards')) {
  const c = JSON.parse(readFileSync(ROOT + 'data/cards/' + f, 'utf8'))
  for (const e of [...(c.retail.msrp_history ?? []), ...(c.provenance_events ?? [])]) if (e.source_url) urls.add(e.source_url)
}

const list = [...urls], dead = [], last = new Map()
let i = 0
async function worker() {
  while (i < list.length) {
    const url = list[i++], host = new URL(url).host
    const at = Math.max(Date.now(), last.get(host) ?? 0)
    last.set(host, at + 1500) // one request per host every 1.5 s
    await new Promise((r) => setTimeout(r, at - Date.now()))
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check/1.0)', Accept: 'text/html' }, signal: AbortSignal.timeout(20000) })
      res.body?.cancel()
      if (res.status === 404 || res.status === 410) dead.push(url)
    } catch (e) {
      if (e.cause?.code === 'ENOTFOUND') dead.push(url)
    }
  }
}
await Promise.all(Array.from({ length: 12 }, worker))
writeFileSync(ROOT + 'data/shared/dead_links.json', JSON.stringify({ checked: new Date().toISOString().slice(0, 10), urls: dead.sort() }, null, 1) + '\n')
console.log(`${dead.length} of ${list.length} cited price and history pages did not load`)
