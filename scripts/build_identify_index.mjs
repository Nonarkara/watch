// Precomputes what the photo identifier compares against: one text vector per watch.
// Run by hand after watches change: npm run data:identify
import { readFileSync, writeFileSync } from 'node:fs'
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers'
import { MODEL, REVISION, DIM, pack, unit } from '../src/lib/identify-shared.ts'

const root = new URL('..', import.meta.url).pathname
const { cards } = JSON.parse(readFileSync(root + 'public/data.json', 'utf8'))
const opts = { revision: REVISION, dtype: 'q8' }
const [tok, text] = await Promise.all([AutoTokenizer.from_pretrained(MODEL, opts), CLIPTextModelWithProjection.from_pretrained(MODEL, opts)])

async function embed(prompts) {
  const { text_embeds: t } = await text(tok(prompts, { padding: true, truncation: true }))
  return prompts.map((_, k) => unit(Array.from(t.data.slice(k * DIM, (k + 1) * DIM))))
}

const out = []
for (const { id, identity: i } of cards) {
  // of seven wordings tried on photos of register watches, this one ranked the right watch highest
  const vecs = await embed([
    `a photo of a ${i.brand} ${i.name} wristwatch`,
    `a ${i.brand} watch`,
    `${[i.brand, i.collection].filter(Boolean).join(' ')}. ${i.one_liner}`.slice(0, 200),
  ])
  out.push([id, pack(unit(vecs[0].map((_, k) => vecs[0][k] + vecs[1][k] + vecs[2][k])))])
}
// what a photo might be instead of a watch, to say so rather than guess
const gates = (await embed(['a photo of a wristwatch', 'a photo of a person', 'a photo of an animal', 'a photo of food',
  'a photo of a landscape', 'a photo of a document', 'a photo of a car', 'a photo of a room'])).map(pack)
writeFileSync(root + 'public/data/identify.json', JSON.stringify({ model: MODEL, revision: REVISION, gates, cards: out }))
console.log(`✓ ${out.length} watches indexed`)
