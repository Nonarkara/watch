// Fun facts, who a watch suits, and whether it suits you. Everything here is either
// counted from the register or a stated rule over the specification on file. Where the
// record is silent the answer is "can't tell". Nothing is inferred from the visitor's photo.
import type { Card } from './data.ts'
import { usd } from './format.ts'

type Case = 'steel' | 'precious' | 'titanium' | 'resin' | 'mixed' | 'other'
type Wind = 'hand' | 'self' | 'battery' | 'other'
type Purpose = 'dive' | 'travel' | 'pilot' | 'field' | 'tough' | 'chrono' | 'calendar' | 'dress' | null

/** a pocket watch has no wrist to fit */
export const pocket = (c: Card) => /^A pocket /.test(c.identity.one_liner)

// the record's own words give these a width
const WIDTH: Record<string, number> = { 'cartier-santos-w2sa0016': 35.1, 'casio-a158wa': 36.8, 'casio-a159w': 36.8, 'casio-f-91w': 33.2, 'journe-elegante-48': 40 }

/** The width across the wrist. For rectangular, tonneau and digital-square cases the one
 *  figure on file can be the length, so there it is null and the page says it can't tell. */
export function widthOf({ id, identity: i }: Card): number | null {
  return WIDTH[id] ?? (/^(cartier-(tank|santos|panthere)|richard-?mille|casio-(a1|ae|dw|f-?91|g|mrg)|jlc-reverso|journe-elegante|louis-richard)/.test(id)
    ? null : i.case.diameter_mm || null)
}

/** what the case on file is made of; versions sold in other metals are not this watch */
export function caseOf({ identity: i }: Card): Case {
  const m = i.case.material.toLowerCase().replace(/[(,]\s*(also|later)\b.*$/, '')
  if (/resin/.test(m)) return 'resin'
  const gold = /gold|platinum/.test(m), steel = /steel/.test(m), ti = /titanium|ti64/.test(m)
  if (/two-tone/.test(m) || +gold + +steel + +ti > 1) return 'mixed'
  return gold ? 'precious' : steel ? 'steel' : ti ? 'titanium' : 'other'
}

// Spring Drive comes both hand- and self-wound, so it is read by calibre; 1210 is Journe's quartz
const CALIBRE: Record<string, Wind> = { '7R14': 'hand', '9R31': 'hand', '9R65': 'self', '9R66': 'self', '9R96': 'self', '1210': 'battery' }

export function windOf({ identity: i }: Card): Wind {
  const t = i.movement.type.toLowerCase()
  if (CALIBRE[i.movement.caliber]) return CALIBRE[i.movement.caliber]
  if (/quartz|solar|eco-drive/.test(t)) return 'battery'
  if (/manual/.test(t)) return 'hand'
  return /automatic/.test(t) ? 'self' : 'other'
}

// read by hand from the record, where the name and one-liner do not say it or say it misleadingly
const CHECKED: Record<string, Purpose> = {
  'breitling-superocean-heritage-57': 'dive', 'certina-ds-ph200m': 'dive', 'omega-2531-80': 'dive',
  'omega-seamaster-300-heritage': 'dive', 'seiko-sla023-mm300': 'dive', 'tagheuer-aquaracer-way101a': 'dive',
  'tudor-bb58-79030b': 'dive', 'tudor-pelagos-25600tn': 'dive', 'oris-big-crown-pointer-date': 'pilot',
  'timex-expedition-tw4b272': 'field', 'casio-ae-1200': 'field', 'casio-mrg-b5000': 'tough',
  'jlc-reverso-tribute-duoface': 'travel',
  'citizen-attesa-at8185-71e': null, // its calendar sets itself by satellite
}

/** what it was built to do: checked by hand, then from its name, then its one-line description */
export function purposeOf({ id, identity: i }: Card): Purpose {
  if (id in CHECKED) return CHECKED[id]
  const name = `${i.name} ${i.collection ?? ''}`.toLowerCase(), about = i.one_liner.toLowerCase()
  if (/g-shock/.test(name)) return 'tough'
  if (/submariner|sea-dweller|submersible|\bdivers?\b/.test(name)
    || (/\bdive watch|\bdiver\b/.test(about) && !/no dive|without a rotating dive/.test(about))) return 'dive'
  if (/\bgmt\b|travel time|sky-dweller/.test(name) || /\bgmt\b/.test(about)) return 'travel'
  if (/pilot|navitimer|navihawk/.test(name)) return 'pilot'
  if (/\bfield\b|explorer|ranger|alpinist/.test(name)) return 'field'
  if (/chronograph/.test(`${name} ${i.movement.type}`)) return 'chrono'
  if (/(perpetual|annual) calendar|moon ?phase/.test(`${name} ${about}`)) return 'calendar'
  return /dress watch/.test(about) ? 'dress' : null
}

const PURPOSE: Record<Exclude<Purpose, null>, [title: string, reading: string]> = {
  dive: ['The swimmer', 'Built as a dive watch. It suits someone who would rather not take it off near water.'],
  travel: ['The traveller', 'It keeps a second time zone. It suits someone whose family, work or heart is in another one.'],
  pilot: ['The navigator', 'It comes from pilots’ instruments. It suits someone who wants to read the time in one look.'],
  field: ['The walker', 'It comes from field and expedition watches. It suits someone who wants it plain, legible and outdoors.'],
  tough: ['The tester', 'Built as a G-Shock, to survive being dropped. It suits someone who is hard on their things.'],
  chrono: ['The timekeeper', 'It is a stopwatch as well as a watch. It suits someone who likes pressing buttons, and has something to time.'],
  calendar: ['The planner', 'It tracks more than the hour. It suits someone patient enough to set it properly.'],
  dress: ['The quiet dresser', 'Made as a dress watch. It suits someone who wants to be noticed second.'],
}
const WINDER: Record<Wind, [string, string | null]> = {
  hand: ['The winder', 'It is wound by hand. It suits someone who likes a small job each morning; forget, and it stops.'],
  self: ['The daily wearer', 'It winds from the movement of your arm. It suits someone who wears one watch most days; in a drawer it stops.'],
  battery: ['The punctual one', 'It runs on quartz. It suits someone who wants the right time without looking after it.'],
  other: ['The curious one', null],
}

/** a character sketch from the specification, with the fact behind each line */
export function wearer(card: Card): { title: string; lines: string[] } {
  if (pocket(card)) return { title: 'Nobody, on the wrist', lines: ['It is a pocket watch, so our questions about wrists do not apply.'] }
  const purpose = purposeOf(card), wind = WINDER[windOf(card)], mm = widthOf(card)
  const lines = [
    purpose && PURPOSE[purpose][1],
    wind[1],
    caseOf(card) === 'precious' ? `The case is ${card.identity.case.material}. Gold and platinum mark easily, so it suits someone at ease with that.` : null,
    mm && mm <= 36 ? `At ${mm} mm it is small by today’s habits. It suits someone who does not need it seen across a room.` : null,
    mm && mm >= 44 ? `At ${mm} mm it is large. It suits someone happy for it to be seen across a room.` : null,
    card.identity.produced.discontinued ? 'It is out of production. It suits someone who enjoys the hunt.' : null,
  ].filter((l): l is string => !!l)
  return { title: purpose ? PURPOSE[purpose][0] : wind[0], lines }
}

const share = (n: number, of: number) => Math.round((n / of) * 100)

/** counted from the register, so each one can be checked and none can be invented */
export function funFacts(card: Card, cards: Card[]): string[] {
  const { identity: i, retail, scarcity_public: s } = card
  const facts: string[] = []
  const all = cards.length
  const size = widthOf(card)
  if (size) {
    const widths = cards.map(widthOf).filter((w): w is number => w !== null)
    const wider = share(widths.filter((w) => w < size).length, widths.length)
    const smaller = share(widths.filter((w) => w > size).length, widths.length)
    if (smaller >= 70) facts.push(`At ${size} mm it is narrower than ${smaller}% of the watches we hold a width for.`)
    if (wider >= 70) facts.push(`At ${size} mm it is wider than ${wider}% of the watches we hold a width for.`)
  }
  const wind = windOf(card), sameWind = cards.filter((c) => windOf(c) === wind).length
  if (wind === 'hand' || wind === 'battery') facts.push(`Only ${sameWind} of our ${all} watches ${wind === 'hand' ? 'are wound by hand' : 'run on quartz'}. This is one of them.`)
  const metal = caseOf(card), sameMetal = cards.filter((c) => caseOf(c) === metal).length
  if (metal === 'titanium' || metal === 'resin')
    facts.push(`Only ${sameMetal} of our ${all} watches have a ${metal} case. This is one of them.`)
  const { start_year: from, end_year: to, discontinued, start_year_unverified: unsure } = i.produced
  if (from && !unsure) {
    const older = cards.filter((c) => c.identity.produced.start_year && c.identity.produced.start_year < from).length
    if (to && discontinued && to > from) facts.push(`It was made from ${from} to ${to}.`)
    if (from < 1990) facts.push(older ? `It dates from ${from}. Only ${older} of our ${all} watches ${older === 1 ? 'has' : 'have'} an earlier date on file.` : `It dates from ${from}. No watch in our register has an earlier date on file.`)
  }
  const run = s.limited_edition
  if (run.is_limited && run.stated_size && run.stated_size > 1 && run.source_url)
    facts.push(`Recorded as a run of ${run.stated_size.toLocaleString('en-US')}, according to ${new URL(run.source_url).hostname.replace('www.', '')}.`)
  const rows = retail.price_withheld ? [] : retail.msrp_history
  if (rows.length > 1 && rows.at(-1)!.effective_year > rows[0].effective_year)
    facts.push(`Its list price was ${usd(rows[0].price_usd)} in ${rows[0].effective_year} and ${usd(rows.at(-1)!.price_usd)} in ${rows.at(-1)!.effective_year}.`)
  return facts
}

export const QUESTIONS = [
  { id: 'wrist', ask: 'Your wrist', options: [['small', 'Under 16 cm'], ['mid', '16–18 cm'], ['large', 'Over 18 cm']] },
  { id: 'days', ask: 'You would wear it', options: [['desk', 'Every day, indoors'], ['hard', 'Outdoors and for sport'], ['rare', 'Now and then']] },
  { id: 'care', ask: 'Winding a watch', options: [['ritual', 'I would enjoy it'], ['none', 'It should run by itself']] },
  { id: 'look', ask: 'You want it to be', options: [['quiet', 'Quiet'], ['seen', 'Noticed']] },
] as const
export type Answers = Partial<Record<(typeof QUESTIONS)[number]['id'], string>>
export type Fits = 'yes' | 'partly' | 'no' | 'unknown'
type Reading = [Fits, string]

const RULES: Record<keyof Answers & string, (c: Card, a: string) => Reading> = {
  wrist: (c, a) => {
    const mm = widthOf(c)
    if (!mm) return ['unknown', 'The record does not settle how wide this case is, so measure it.']
    const [lo, hi, max] = a === 'small' ? [0, 37, 40] : a === 'mid' ? [36, 42, 44] : [40, 99, 99]
    if (mm > max) return ['no', `${mm} mm is likely to overhang.`]
    if (mm > hi) return ['partly', `${mm} mm is on the large side for you.`]
    if (mm < lo) return ['partly', `${mm} mm will look small on you, which some people want.`]
    return ['yes', `${mm} mm should sit well.`]
  },
  days: (c, a) => {
    const metal = caseOf(c), wind = windOf(c), purpose = purposeOf(c), mm = widthOf(c)
    if (a === 'hard') {
      if (metal === 'precious') return ['no', 'Gold and platinum mark easily.']
      if (purpose === 'dive') return ['yes', 'It was made for water. Have the seals checked before you swim.']
      if (purpose === 'tough') return ['yes', 'It was built to survive being dropped. Check its water rating before you swim.']
      if (purpose === 'field') return ['yes', 'It was made for outdoor use. Check its water rating before you swim.']
      if (metal === 'other') return ['unknown', 'We cannot tell from the case on file.']
      return ['partly', purpose === 'dress' ? 'We file it as a dress watch. Check its water rating before you swim.' : 'We do not file it as a dive, field or shock-resistant watch. Check its water rating before you swim.']
    }
    if (a === 'rare') {
      if (wind === 'battery') return ['yes', 'It will still be right when you pick it up.']
      if (purpose === 'calendar') return ['no', 'If it stops, the calendar has to be set again each time.']
      return wind === 'other' ? ['unknown', 'We cannot tell how long it runs off the wrist.'] : ['partly', 'It will probably have stopped. Set it before you go out.']
    }
    return mm && mm >= 44 ? ['partly', `${mm} mm may not slide under a cuff.`] : ['yes', 'Nothing in the record argues against it.']
  },
  care: (c, a) => {
    const wind = windOf(c)
    if (wind === 'other') return ['unknown', 'We cannot tell from the movement on file how it is wound.']
    if (a === 'ritual') return wind === 'hand' ? ['yes', 'It is wound by hand.'] : wind === 'self' ? ['partly', 'It winds itself while you wear it.'] : ['no', 'It runs on quartz. There is nothing to wind.']
    return wind === 'battery' ? ['yes', 'It runs on quartz.'] : wind === 'self' ? ['yes', 'It winds itself, as long as you wear it.'] : ['no', 'You have to wind it by hand.']
  },
  look: (c, a) => {
    const mm = widthOf(c), loud = +(caseOf(c) === 'precious') + +(caseOf(c) === 'mixed') + +(!!mm && mm >= 43)
    const why = `Going by metal and size only: ${c.identity.case.material}${mm ? `, ${mm} mm` : ''}. A famous name draws eyes too.`
    if (a === 'quiet') return [loud > 1 ? 'no' : loud ? 'partly' : 'yes', why]
    return [loud ? 'yes' : 'partly', why]
  },
}

export function fit(card: Card, answers: Answers) {
  const readings = QUESTIONS.flatMap(({ id }) => {
    const a = answers[id]
    if (!a) return []
    const [fits, why] = RULES[id](card, a)
    return [{ id, fits, why }]
  })
  const n = (f: Fits) => readings.filter((r) => r.fits === f).length
  const done = readings.length === QUESTIONS.length
  const title = !readings.length ? 'Four questions'
    : !done ? `${QUESTIONS.length - readings.length} to go`
    : n('no') > 1 || (n('no') && n('yes') < 2) ? 'Probably not yours'
    : n('no') ? 'Yes, with one catch'
    : n('unknown') > 1 ? 'We can’t tell'
    : n('yes') > 2 ? 'It suits you'
    : 'It could'
  return { readings, done, title }
}

/** watches in the register that answer more of the four with a yes and none with a no */
export function better(card: Card, cards: Card[], answers: Answers): Card[] {
  const yes = (c: Card) => fit(c, answers).readings.filter((r) => r.fits === 'yes').length
  const near = (c: Card) => +(c.identity.tier === card.identity.tier) * 2 + +(c.identity.brand === card.identity.brand) + +(purposeOf(c) === purposeOf(card))
  const mine = yes(card)
  return cards.filter((c) => !pocket(c) && yes(c) > mine && fit(c, answers).readings.every((r) => r.fits === 'yes' || r.fits === 'partly'))
    .sort((a, b) => yes(b) - yes(a) || near(b) - near(a)).slice(0, 3)
}
