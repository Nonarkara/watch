// Photo identification in the visitor's own browser: an open CLIP model (MIT) turns the
// photo into a vector, compared with vectors precomputed from the register. The photo
// is never uploaded. Loaded only when someone picks a photo.
import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { REVISION, MODEL_PARTS, MODEL_BYTES, MODEL_SHA256, unpack, rank, notAWatch, type Entry, type Family } from './identify-shared.ts'
import type { Card } from './data.ts'

// same-origin pieces written by scripts/fetch_model.mjs; the revision busts the cache
const PARTS = Array.from({ length: MODEL_PARTS }, (_, i) => `/model/vision-${i}.bin?v=${REVISION.slice(0, 8)}`)
const SIZE = 224
const MEAN = [0.48145466, 0.4578275, 0.40821073]
const STD = [0.26862954, 0.26130258, 0.27577711]

ort.env.wasm.wasmPaths = { wasm: wasmUrl }
ort.env.wasm.numThreads = 1

const CACHE = `identify-${REVISION.slice(0, 8)}`
let onProgress: (share: number) => void = () => {}

/** download once, keep it for next time */
async function modelBytes(): Promise<Uint8Array<ArrayBuffer>> {
  const store = await globalThis.caches?.open(CACHE).catch(() => null)
  // one buffer, filled piece by piece: phones cannot spare several copies of 87 MB
  const bytes = new Uint8Array(MODEL_BYTES)
  let got = 0
  for (const url of PARTS) {
    let res = await store?.match(url)
    if (!res) {
      res = await fetch(url)
      // a missing file answers 200 with the app's HTML, which must not be cached as a model
      if (!res.ok || res.headers.get('content-type')?.includes('html')) throw new Error(`model ${res.status}`)
      await store?.put(url, res.clone()).catch(() => {})
    }
    const chunk = new Uint8Array(await res.arrayBuffer())
    if (got + chunk.length > MODEL_BYTES) break
    bytes.set(chunk, got); got += chunk.length
    onProgress(got / MODEL_BYTES)
  }
  const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
  if (got !== MODEL_BYTES || sha !== MODEL_SHA256) {
    await globalThis.caches?.delete(CACHE).catch(() => {})
    throw new Error('model download damaged')
  }
  return bytes
}

// the camera and the photo share one download, however quickly the picture is taken
let bytes: Promise<Uint8Array<ArrayBuffer>> | null = null
const fetched = () => bytes ??= modelBytes().catch((e) => { bytes = null; throw e })
/** start the download while the visitor is still lining up the shot */
export const prefetch = () => { if (!session) fetched().catch(() => {}) }

let session: Promise<ort.InferenceSession> | null = null
function load() {
  session ??= fetched()
    .then((model) => ort.InferenceSession.create(model).finally(() => { bytes = null }).catch(async (e) => {
      // never keep a copy that will not run: the next try downloads it again
      await globalThis.caches?.delete(CACHE).catch(() => {})
      throw e
    }))
    // a dropped connection keeps the pieces already fetched
    .catch((e) => { session = null; throw e })
  return session
}

/** centre square of the photo, as the model expects it */
async function pixels(photo: Blob): Promise<ort.Tensor> {
  // shrink while decoding, so a 48-megapixel photo is not held at full size
  const bitmap = await createImageBitmap(photo, { resizeWidth: SIZE * 3, resizeQuality: 'high' })
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  bitmap.close()
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE)
  const out = new Float32Array(3 * SIZE * SIZE)
  for (let p = 0; p < SIZE * SIZE; p++)
    for (let c = 0; c < 3; c++) out[c * SIZE * SIZE + p] = (data[p * 4 + c] / 255 - MEAN[c]) / STD[c]
  return new ort.Tensor('float32', out, [1, 3, SIZE, SIZE])
}

interface Index { gates: string[]; cards: [string, string][] }

export async function identify(photo: Blob, cards: Card[], progress: (share: number) => void):
  Promise<{ watch: boolean; families: Family[] }> {
  onProgress = progress
  const [index, model] = await Promise.all([
    fetch('/data/identify.json').then((r) => { if (!r.ok) throw new Error(`index ${r.status}`); return r.json() as Promise<Index> }),
    load().then((m) => { onProgress(1); return m }),
  ])
  const raw = (await model.run({ pixel_values: await pixels(photo) })).image_embeds.data as Float32Array
  const norm = Math.hypot(...raw)
  const vec = raw.map((x) => x / norm)
  const byId = new Map(cards.map((c) => [c.id, c]))
  const entries: Entry[] = index.cards.flatMap(([id, text]) => {
    const c = byId.get(id)
    return c ? [{ id, family: `${c.identity.brand}|${c.identity.collection ?? c.id}`, text: unpack(text) }] : []
  })
  const [watch, ...other] = index.gates.map(unpack)
  return { watch: !notAWatch(vec, { watch, other }), families: rank(vec, entries) }
}
