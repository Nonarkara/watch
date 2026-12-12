import type { Card } from './data.ts'

export function hasExactReferenceMedia(card: Card): boolean {
  return card.media.some(photo => photo.match === 'exact_reference')
}
