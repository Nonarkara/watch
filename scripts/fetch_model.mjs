// The vision model is served from our own site, so no third party sees visitors.
// Cloudflare Pages caps a file at 25 MB, so it ships in four pieces. Not committed:
// fetched at build time from a pinned revision and refused if the checksum differs.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { MODEL, REVISION, MODEL_SHA256, MODEL_PARTS } from '../src/lib/identify-shared.ts'

const dir = new URL('../public/model/', import.meta.url)
const part = (i) => new URL(`vision-${i}.bin`, dir)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const parts = [...Array(MODEL_PARTS).keys()]

if (parts.every((i) => existsSync(part(i))) && sha(Buffer.concat(parts.map((i) => readFileSync(part(i))))) === MODEL_SHA256) process.exit(0)
const res = await fetch(`https://huggingface.co/${MODEL}/resolve/${REVISION}/onnx/vision_model_quantized.onnx`)
if (!res.ok) throw new Error(`model download failed: ${res.status}`)
const bytes = Buffer.from(await res.arrayBuffer())
if (sha(bytes) !== MODEL_SHA256) throw new Error('model checksum mismatch')
mkdirSync(dir, { recursive: true })
const size = Math.ceil(bytes.length / MODEL_PARTS)
for (const i of parts) writeFileSync(part(i), bytes.subarray(i * size, (i + 1) * size))
console.log(`✓ model fetched: ${MODEL_PARTS} pieces`)
