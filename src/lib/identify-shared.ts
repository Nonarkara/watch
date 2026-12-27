// Shared by the index build (node) and the in-browser identifier.
export const MODEL = 'Xenova/clip-vit-base-patch16'
export const REVISION = '342fdf2f67aded64d138ff074745fb4a5d2bba5f'
export const DIM = 512
export const MODEL_SHA256 = '44eece4fe5fe4e0359a88268a327adf758633a1aade3917690b952bef1501f96'
export const MODEL_PARTS = 4
export const MODEL_BYTES = 87461602

/** vector -> base64 int8, scaled to its own largest value; plenty for ranking, a quarter of the size */
export function pack(v: number[]): string {
  const max = Math.max(...v.map(Math.abs))
  return btoa(String.fromCharCode(...v.map((x) => Math.round(x / max * 127) & 255)))
}
/** back to a unit vector */
export function unpack(s: string): Float32Array {
  const bin = atob(s)
  const v = Float32Array.from({ length: bin.length }, (_, i) => (bin.charCodeAt(i) << 24) >> 24)
  const n = Math.hypot(...v)
  return v.map((x) => x / n)
}
export function unit(v: number[]): number[] {
  const n = Math.hypot(...v)
  return v.map((x) => x / n)
}

// Ranking. Watches of one maker and collection look alike, so we offer collections,
// then let the owner pick the reference.
export interface Entry { id: string; family: string; text: Float32Array }
export interface Family { family: string; score: number; ids: string[] }

const dot = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }

export function rank(photo: Float32Array, entries: Entry[]): Family[] {
  const families = new Map<string, { id: string; score: number }[]>()
  for (const e of entries) {
    const list = families.get(e.family) ?? []
    families.set(e.family, [...list, { id: e.id, score: dot(photo, e.text) }])
  }
  return [...families].map(([family, list]) => {
    list.sort((a, b) => b.score - a.score)
    return { family, score: list[0].score, ids: list.map((x) => x.id) }
  }).sort((a, b) => b.score - a.score)
}

/** true when the photo sits closer to some other subject than to a wristwatch */
export function notAWatch(photo: Float32Array, gates: { watch: Float32Array; other: Float32Array[] }): boolean {
  return gates.other.some((o) => dot(photo, o) > dot(photo, gates.watch))
}
