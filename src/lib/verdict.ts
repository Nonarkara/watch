// What the identifier may say about a watch, read off the record only. When the
// evidence is not there the answer is "no call" or "not on file", never a guess.
import type { Card } from './data.ts'

export interface Verdict { lean: 'keep' | 'sell' | 'none'; title: string; why: string }

export function keepOrSell(card: Pick<Card, 'computed'>): Verdict {
  const { estimate, premium } = card.computed
  const none = (why: string): Verdict => ({ lean: 'none', title: 'No call', why })
  if (estimate.value == null) return none(estimate.n
    ? `We hold ${estimate.n} comparable sale${estimate.n === 1 ? '' : 's'}. It takes three before we say anything.`
    : 'We hold no comparable sales for this watch, so we cannot tell what a sale would fetch.')
  if (estimate.stale) return none(`The sales we hold are old (newest ${estimate.as_of?.slice(0, 7)}). Check live offers first.`)
  if (premium.value == null) return none('We hold sales but no list price to measure them against.')
  const year = premium.vs?.match(/^\d{4}/)?.[0]
  const listed = year ? `the ${year} list price` : 'the list price'
  // the gap is a fact about one list price; it says nothing about the price in shops today
  const unknown = premium.stale_baseline ? ' Today’s list price is not on record.' : ''
  const gap = Math.round(Math.abs(premium.value))
  return premium.value > 5
    ? { lean: 'sell', title: 'On price, the record points to selling', why: `The middle of ${estimate.n} recorded sales is ${gap}% above ${listed}.${unknown}` }
    : { lean: 'keep', title: 'On price, the record gives no reason to sell', why: `The middle of ${estimate.n} recorded sales is ${premium.value < 0 ? `${gap}% below` : 'about level with'} ${listed}.${unknown}` }
}

/** the newest list price that has a source, with that source's own year and figure */
export const listPrice = (card: Pick<Card, 'retail'>) => card.retail.price_withheld ? undefined : card.retail.msrp_history.at(-1)

/** the collection, without the maker repeated ("Casio Casio Classic"); some watches have none */
export function line({ identity: i }: Pick<Card, 'identity'>): string {
  const c = i.collection ?? ''
  return c.startsWith(`${i.brand} `) ? c.slice(i.brand.length + 1) : c
}

const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

export function searchCards(cards: Card[], query: string): Card[] {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  const exact = (c: Card) => fold(c.identity.reference) === terms.join(' ') ? 0 : 1
  return cards.filter((c) => {
    const i = c.identity
    const hay = fold(`${i.brand} ${i.collection ?? ''} ${i.name} ${i.reference} ${i.nickname ?? ''} ${i.movement.caliber ?? ''}`)
    return terms.every((t) => hay.includes(t))
  }).sort((a, b) => exact(a) - exact(b)).slice(0, 8)
}
