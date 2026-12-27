// Photograph a watch, get what the register knows about it. The visitor confirms the
// match; everything after that is read off the record, never guessed.
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Card } from '../lib/data'
import type { Family } from '../lib/identify-shared'
import { keepOrSell, line, listPrice, searchCards } from '../lib/verdict'
import { usd } from '../lib/format'
import './identify.css'

// English Wikipedia article for the maker, checked by hand; no entry, no excerpt.
const WIKI: Record<string, string> = {
  'A. Lange & Söhne': 'A. Lange & Söhne', 'Audemars Piguet': 'Audemars Piguet', 'Bell & Ross': 'Bell & Ross',
  Blancpain: 'Blancpain', Breguet: 'Breguet (brand)', Breitling: 'Breitling SA', Cartier: 'Cartier (brand)',
  Casio: 'Casio', Certina: 'Certina', Chopard: 'Chopard', Citizen: 'Citizen Watch', 'F.P. Journe': 'F. P. Journe',
  'Glashütte Original': 'Glashütte Original', 'Grand Seiko': 'Grand Seiko', Hamilton: 'Hamilton Watch Company',
  Hublot: 'Hublot', IWC: 'IWC Schaffhausen', 'Jaeger-LeCoultre': 'Jaeger-LeCoultre', Longines: 'Longines',
  'MB&F': 'MB&F', 'Maurice Lacroix': 'Maurice Lacroix', Mido: 'Mido (watch)', 'Nomos Glashütte': 'Nomos Glashütte',
  Omega: 'Omega SA', Orient: 'Orient Watch', Oris: 'Oris', Panerai: 'Panerai', 'Patek Philippe': 'Patek Philippe',
  'Philippe Dufour': 'Philippe Dufour', Rado: 'Rado (watchmaker)', 'Richard Mille': 'Richard Mille', Rolex: 'Rolex',
  Seiko: 'Seiko', 'TAG Heuer': 'TAG Heuer', Timex: 'Timex Group USA', Tissot: 'Tissot', Tudor: 'Tudor Watches',
  'Vacheron Constantin': 'Vacheron Constantin', Zenith: 'Zenith (watchmaker)',
}

// Commons originals run to many megabytes; ask it for a thumbnail instead
const small = (url: string) => url.startsWith('https://upload.wikimedia.org/')
  ? `https://commons.wikimedia.org/wiki/Special:FilePath/${url.split('/').pop()}?width=120` : url

type State =
  | { step: 'idle' }
  | { step: 'working'; share: number }
  | { step: 'error'; message: string }
  | { step: 'choose'; watch: boolean; families: Family[] }

const name = (c: Card) => c.identity.nickname ? `${c.identity.name} “${c.identity.nickname}”` : c.identity.name
// the photographs are used under licences that ask for author, licence and source,
// so a photograph with no author on record is not shown
const photoOf = (c: Card) => c.media[0]?.credit ? c.media[0] : undefined

function Credit({ card }: { card: Card }) {
  const m = photoOf(card)
  if (!m) return null
  return <a className="identify-credit micro dim" href={m.source_url} target="_blank" rel="noreferrer">Photo: {m.credit}{m.license ? `, ${m.license}` : ''} ↗</a>
}

export function Identify({ cards }: { cards: Card[] }) {
  const camera = useRef<HTMLInputElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const run = useRef(0)
  const [photo, setPhoto] = useState<string | null>(null)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [family, setFamily] = useState<string[] | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const status = useRef<HTMLDivElement>(null)
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])
  // on a phone the answer lands below the fold: bring it up
  useEffect(() => { if (state.step !== 'idle') status.current?.scrollIntoView({ block: 'start' }) }, [state.step])
  const which = useRef<HTMLParagraphElement>(null)
  useEffect(() => { which.current?.focus() }, [family])
  const search = useRef<HTMLInputElement>(null)

  async function start(file: File | undefined) {
    if (!file) return
    const id = ++run.current
    setPhoto(URL.createObjectURL(file)); setFamily(null); setPicked(null); setQuery('')
    setState({ step: 'working', share: 0 })
    try {
      const { identify } = await import('../lib/identify')
      const result = await identify(file, cards, (share) => { if (id === run.current) setState({ step: 'working', share }) })
      if (id === run.current) setState({ step: 'choose', ...result })
    } catch (e) {
      console.error(e)
      if (id !== run.current) return
      run.current++ // the model may still be downloading: its progress must not replace the error
      setState({
        step: 'error',
        message: e instanceof DOMException && /source image|decode/i.test(e.message)
          ? 'We could not read that picture. Try a JPEG or PNG.'
          : 'The identifier could not run on this device or connection. You can still search by name below.',
      })
    }
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    void start(e.target.files?.[0]); e.target.value = ''
  }

  function choose(ids: string[]) {
    setFamily(ids)
    setPicked(ids.length === 1 ? ids[0] : null)
  }

  function back() { setFamily(null); setPicked(null); status.current?.focus() }

  const found = searchCards(cards, query)
  const card = picked ? byId.get(picked) : undefined

  return (
    <div className="identify">
      <p className="identify-ask">Got a watch? Photograph it.</p>
      <div className="identify-actions">
        <button type="button" className="btn identify-camera" onClick={() => camera.current?.click()}>TAKE A PHOTO</button>
        <button type="button" className="btn identify-upload" onClick={() => upload.current?.click()}>UPLOAD A PHOTO</button>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
        <input ref={upload} type="file" accept="image/*" hidden onChange={pick} />
      </div>
      <p className="micro dim identify-privacy">Your photo stays on your device. First use downloads an 87 MB model.</p>

      {state.step !== 'idle' && (
        <div className="identify-result">
          <div className="identify-status" role="status" ref={status} tabIndex={-1}>
            {photo && state.step !== 'error' && <img src={photo} alt="Your photo" />}
            <p>
              {state.step === 'working' && (state.share < 1
                ? `Getting the identifier ready… ${Math.round(state.share * 100)}%`
                : `Comparing with ${cards.length} watches…`)}
              {state.step === 'error' && state.message}
              {state.step === 'choose' && (card
                ? `${card.identity.brand} ${line(card)}. Check the reference on your watch matches ${card.identity.reference}.`
                : state.watch
                  ? `Visual guesses from our ${cards.length} watches, often wrong on the exact model. Which is yours?`
                  : 'This does not look like a wristwatch. Try a straight, close photo of the dial, or search by name.')}
            </p>
          </div>

          {state.step === 'choose' && family && (
            <button type="button" className="btn secondary identify-back" onClick={back}>{state.watch ? '← BACK TO MATCHES' : '← START THE SEARCH AGAIN'}</button>
          )}

          {state.step === 'choose' && state.watch && !family && (
            <>
              <ul className="identify-list">
                {state.families.slice(0, 6).map((f) => {
                  const lead = f.ids.map((id) => byId.get(id)!).find(photoOf) ?? byId.get(f.ids[0])!
                  return (
                    <li key={f.family}>
                      <button type="button" onClick={() => choose(f.ids)}>
                        {photoOf(lead) && <img src={small(lead.media[0].url)} alt="" loading="lazy" />}
                        <span><strong>{lead.identity.brand}</strong> {line(lead)}
                          <span className="micro dim">{f.ids.length === 1 ? lead.identity.reference : `${f.ids.length} references`}</span></span>
                      </button>
                      <Credit card={lead} />
                    </li>
                  )
                })}
              </ul>
              <button type="button" className="btn secondary identify-back" onClick={() => search.current?.focus()}>NONE OF THESE</button>
            </>
          )}

          {family && family.length > 1 && !card && (
            <>
              <p ref={which} tabIndex={-1}>Which reference? It is usually on the case back, the papers or between the lugs.</p>
              <ul className="identify-list">
                {family.map((id) => {
                  const c = byId.get(id)!
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => setPicked(id)}>
                        {photoOf(c) && <img src={small(c.media[0].url)} alt="" loading="lazy" />}
                        <span><strong>{c.identity.reference}</strong> {name(c)}</span>
                      </button>
                      <Credit card={c} />
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {card && <Report card={card} cards={cards} />}

          {state.step !== 'working' && (
            <div className="identify-search">
              <label htmlFor="identify-q">Not it? Search by brand, model or reference</label>
              <input id="identify-q" ref={search} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
              <div aria-live="polite">
                {query.trim() && (
                  <ul className="identify-list">
                    {found.map((c) => (
                      <li key={c.id}><button type="button" onClick={() => { setFamily([c.id]); setPicked(c.id); setQuery('') }}>
                        <span><strong>{c.identity.brand}</strong> {name(c)} <span className="micro dim">{c.identity.reference}</span></span>
                      </button></li>
                    ))}
                    {!found.length && <li>No match in our register. <a href={`https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(query + ' watch')}`} target="_blank" rel="noreferrer">Search Wikipedia ↗</a></li>}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Report({ card: c, cards }: { card: Card; cards: Card[] }) {
  const { estimate } = c.computed
  const verdict = keepOrSell(c)
  const listRow = listPrice(c)
  // only sales of this watch; other versions can differ tenfold and stay on the dossier
  const sales = [...c.notable_sales].sort((a, b) => b.date.localeCompare(a.date))
  const events = [
    ...c.provenance_events.map((e) => ({ ...e, from: c })),
    ...cards.filter((o) => o.id !== c.id && o.identity.brand === c.identity.brand && o.identity.collection === c.identity.collection)
      .flatMap((o) => o.provenance_events.map((e) => ({ ...e, from: o }))),
  ].filter((e, i, all) => all.findIndex((x) => x.description === e.description) === i).slice(0, 4)
  const search = encodeURIComponent(`${c.identity.brand} ${c.identity.reference}`)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus() }, [c.id])

  return (
    <article className="identify-report">
      <h2 ref={title} tabIndex={-1}>{c.identity.brand} {name(c)}</h2>
      <p className="micro dim">REFERENCE {c.identity.reference} · <Link to={`/w/${c.id}`}>FULL DOSSIER →</Link></p>

      <div className="identify-columns">
      <div>
      <section>
        <h3>Price range</h3>
        {estimate.value != null ? (
          <>
            <p><strong className="identify-figure">{estimate.band ? `${usd(estimate.band[0])}–${usd(estimate.band[1])}` : usd(estimate.value)}</strong>
              {' '}middle {usd(estimate.value)}{estimate.stale ? ', historical' : ''}.</p>
            <p className="micro dim">{estimate.limitation}</p>
          </>
        ) : sales.length ? (
          <>
            <p>Too few sales of this watch to give a range. {sales.length > 3 ? `The newest 3 of ${sales.length}:` : 'What has been recorded:'}</p>
            <ul>{sales.slice(0, 3).map((s) => (
              <li key={s.url + s.date}><strong>{usd(s.price_usd)}</strong> · <span className="identify-venue">{s.venue}</span>, {s.date.slice(0, 7)} · <a href={s.url} target="_blank" rel="noreferrer">source ↗</a></li>
            ))}</ul>
          </>
        ) : <p>No sales of this exact watch on file, so we give no resale range.</p>}
        {c.variant_sales.length > 0 && <p><Link to={`/w/${c.id}`}>The dossier lists {c.variant_sales.length} sale{c.variant_sales.length === 1 ? '' : 's'} of other versions →</Link></p>}
        {listRow ? (
          <p>List price in {listRow.effective_year}: <strong>{usd(listRow.price_usd)}</strong> · <a href={listRow.source_url} target="_blank" rel="noreferrer">source ↗</a>{listRow.source_gone && <span className="dim"> (that page no longer loads)</span>}</p>
        ) : <p className="dim">No list price we can source.</p>}
        <p>Check today’s market: <a href={`https://www.ebay.com/sch/i.html?_nkw=${search}&LH_Sold=1&LH_Complete=1`} target="_blank" rel="noreferrer">eBay sold ↗</a>{' · '}
          <a href={`https://www.chrono24.com/search/index.htm?query=${search}`} target="_blank" rel="noreferrer">Chrono24 asking ↗</a></p>
      </section>

      <section className={`identify-verdict is-${verdict.lean}`}>
        <h3>Keep or sell? {verdict.title}</h3>
        <p>{verdict.why}</p>
        <p className="micro dim">A reading of the record, not financial advice. Condition, box and papers move the price, and we have not seen your watch.</p>
      </section>

      </div>
      <section>
        <h3>Stories</h3>
        {c.narrative.story && <p>{c.narrative.story}</p>}
        {c.narrative.collector_notes && <p>{c.narrative.collector_notes}</p>}
        {events.map((e) => (
          <p key={e.description}><strong>{e.date.slice(0, 4)}{e.from.id !== c.id ? ` · ${e.from.identity.reference}` : ''}</strong> {e.description}{' '}
            <a href={e.source_url} target="_blank" rel="noreferrer">source ↗</a>{e.source_gone && <span className="dim"> (that page no longer loads)</span>}</p>
        ))}
        {c.screen_events.slice(0, 3).map((s) => (
          <p key={s.id}><strong>On screen · {s.title}{s.release_year ? ` (${s.release_year})` : ''}</strong> {s.identification === 'tentative' ? '(Tentative identification.) ' : ''}{s.description} <a href={s.source_url} target="_blank" rel="noreferrer">source ↗</a></p>
        ))}
        <Maker brand={c.identity.brand} />
      </section>
      </div>
    </article>
  )
}

function Maker({ brand }: { brand: string }) {
  const [text, setText] = useState<{ brand: string; extract: string; url: string } | null>(null)
  useEffect(() => {
    const title = WIKI[brand]
    if (!title) return
    const stop = new AbortController()
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { signal: stop.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.extract) setText({ brand, extract: d.extract, url: d.content_urls?.desktop?.page }) })
      .catch(() => {})
    return () => stop.abort()
  }, [brand])
  if (text?.brand !== brand) return null
  return (
    <p><strong>About {brand}</strong> {text.extract}{' '}
      <span className="micro dim">From <a href={text.url} target="_blank" rel="noreferrer">Wikipedia</a>, CC BY-SA 4.0.</span></p>
  )
}
