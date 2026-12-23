#!/usr/bin/env node
// Every fact in a lesson carries a short quote. This fetches each cited page and
// checks the quote is really on it. Needs the network, so it is run by hand
// (npm run lessons:verify), not in `npm test`. A quote that cannot be found
// fails the run: fix the claim or find a source that says it.
//
//   node scripts/verify_lessons.mjs [file-or-files...]   default data/shared/lessons.json

import { readFileSync } from 'node:fs'

const files = process.argv.slice(2)
if (!files.length) files.push('data/shared/lessons.json')

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"' }
export const plain = (s) => s
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<sup\b[\s\S]*?<\/sup>/gi, '') // footnote markers split sentences
  .replace(/<[^>]+>/g, '')
  .replace(/&#(x?[0-9a-f]+);/gi, (_, n) => String.fromCodePoint(n[0] === 'x' || n[0] === 'X' ? parseInt(n.slice(1), 16) : Number(n)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―−]/g, '-')
  .replace(/\s+/g, ' ').toLowerCase()

const pages = new Map()
async function page(url) {
  if (!pages.has(url)) {
    pages.set(url, fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; source-check/1.0)' }, signal: AbortSignal.timeout(30000) })
      .then(async (r) => (r.ok ? { text: plain(await r.text()) } : { error: `HTTP ${r.status}` }))
      .catch((e) => ({ error: e.message })))
  }
  return pages.get(url)
}

let checked = 0
const failures = []
for (const file of files) {
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  for (const lesson of doc.lessons) {
    for (const item of [...lesson.facts, lesson.myth].filter(Boolean)) {
      const { url, quote } = item.source
      const got = await page(url)
      checked++
      if (got.error) failures.push(`${lesson.id}: ${got.error} ${url}`)
      else if (!got.text.includes(plain(quote).trim())) failures.push(`${lesson.id}: quote not on page "${quote}" ${url}`)
    }
  }
}
for (const f of failures) console.log('FAIL', f)
console.log(`${checked - failures.length}/${checked} quotes found on their pages`)
process.exit(failures.length ? 1 : 0)
