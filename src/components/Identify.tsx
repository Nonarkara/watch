// Photograph a watch, get what the register knows about it. The visitor confirms the
// match; everything after that is read off the record, never guessed.
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Card } from '../lib/data'
import type { Family } from '../lib/identify-shared'
import { keepOrSell, line, listPrice, searchCards } from '../lib/verdict'
import { better, fit, funFacts, pocket, QUESTIONS, wearer, widthOf, type Answers, type Fits } from '../lib/wearer'
import { usd, yearsLabel } from '../lib/format'
import { useSaved } from '../lib/saved-store'
import { Ring, Viewfinder } from './Viewfinder'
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
  | { step: 'camera' }
  | { step: 'working'; share: number }
  | { step: 'error'; message: string }
  | { step: 'choose'; watch: boolean; families: Family[] }

const name = (c: Card) => c.identity.nickname ? `${c.identity.name} “${c.identity.nickname}”` : c.identity.name
// the photographs are used under licences that ask for author, licence and source,
// so a photograph with no author on record is not shown
const photoOf = (c: Card) => c.media[0]?.credit ? c.media[0] : undefined

function SafeThumb({ url, alt = '', loading = 'lazy' }: { url?: string; alt?: string; loading?: 'lazy' | 'eager' }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!url || failed === url) return null
  return <img src={url} alt={alt} loading={loading} decoding="async" onError={() => setFailed(url)} />
}

function Credit({ card }: { card: Card }) {
  const m = photoOf(card)
  if (!m) return null
  return <a className="identify-credit micro dim" href={m.source_url} target="_blank" rel="noreferrer">Photo: {m.credit}{m.license ? `, ${m.license}` : ''} ↗</a>
}

export function Identify({ cards, children }: { cards: Card[]; children: ReactNode }) {
  const upload = useRef<HTMLInputElement>(null)
  const run = useRef(0)
  const [photo, setPhoto] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [family, setFamily] = useState<string[] | null>(null)
  const [query, setQuery] = useState('')
  // the chosen watch lives in the address, so a report can be linked, shared and backed out of
  const [params, setParams] = useSearchParams()
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])
  const card = byId.get(params.get('watch') ?? '')
  const choose = (id: string | null) => {
    if (id) setState((s) => s.step === 'camera' ? { step: 'idle' } : s)
    if (id || params.has('watch')) setParams(id ? { watch: id } : {}, { preventScrollReset: true })
  }
  const status = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])
  // Each step replaces the button that was pressed, so focus follows the step. The camera must be
  // in view while it runs, and the matches must be on screen when they arrive.
  const cameraOpen = state.step === 'camera' && !card?.id
  const last = useRef<State['step']>('idle')
  useEffect(() => {
    const from = last.current
    last.current = state.step
    if (cameraOpen) lens.current?.scrollIntoView({ block: 'nearest' })
    else if (state.step !== 'idle' && state.step !== 'camera') {
      status.current?.focus({ preventScroll: true })
      if (state.step !== 'working') status.current?.scrollIntoView({ block: state.step === 'choose' ? 'start' : 'nearest' })
    } else if (from === 'camera') lens.current?.querySelector<HTMLElement>('.lens-open')?.focus({ preventScroll: true })
  }, [state.step, cameraOpen])
  // Back from a report removes the title that held focus, so hand focus to what is left
  const shown = useRef(false)
  useEffect(() => {
    if (!card?.id && shown.current) (status.current ?? lens.current?.querySelector<HTMLElement>('.lens-open'))?.focus({ preventScroll: true })
    shown.current = !!card?.id
  }, [card?.id])
  const which = useRef<HTMLParagraphElement>(null)
  useEffect(() => { which.current?.focus() }, [family])
  const search = useRef<HTMLInputElement>(null)

  function openCamera() {
    run.current++
    setPhoto(null); setFamily(null); choose(null)
    setState({ step: 'camera' })
    void import('../lib/identify').then((m) => m.prefetch()).catch(() => {})
  }

  async function start(file: Blob | undefined) {
    if (!file) return
    const id = ++run.current
    setPhoto(URL.createObjectURL(file)); setFamily(null); setQuery(''); choose(null)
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
          : 'The identifier could not run on this device or connection. You can still search by name.',
      })
    }
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    void start(e.target.files?.[0]); e.target.value = ''
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (!dragging) setDragging(true)
  }

  function onDragLeave(e: DragEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) void start(file)
  }

  const found = searchCards(cards, query)
  const answered = state.step === 'choose' && !card
  const open = state.step === 'working' || state.step === 'error' || answered || !!card

  const ways = (
    <>
      <button type="button" className="btn lens-open" onClick={openCamera}>{photo ? 'TAKE ANOTHER' : 'OPEN THE CAMERA'}</button>
      <button type="button" className={photo ? 'btn secondary lens-upload' : 'btn lens-upload'} onClick={() => upload.current?.click()}>UPLOAD A PHOTO</button>
    </>
  )

  return (
    <div className="identify">
      <div className="identify-intro">{children}</div>

      <div className="identify-lens" ref={lens}>
        {cameraOpen
          ? <Viewfinder onPhoto={(b) => void start(b)} onFail={(message) => setState({ step: 'error', message })} onClose={() => setState({ step: 'idle' })} />
          : (
            <>
              <div
                className={`lens${dragging ? ' is-drop' : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
              >
                {photo ? (
                  <>
                    <img className="lens-view" src={photo} alt="Your photo" />
                    {state.step === 'working' && (
                      <>
                        <div className="lens-working-scrim" aria-hidden="true" />
                        <Ring held={state.share} />
                      </>
                    )}
                  </>
                ) : <><Ring /><div className="lens-ask">{ways}</div></>}
              </div>
              {photo ? <div className="lens-bar">{ways}</div>
                : <p className="micro dim identify-privacy">Your photo stays on your device. First use downloads an 87 MB model.</p>}
            </>
          )}
        <input ref={upload} type="file" accept="image/*" hidden onChange={pick} />
      </div>

      <div className="identify-search">
        <label htmlFor="identify-q">Or search by brand, model or reference</label>
        <input
          id="identify-q"
          ref={search}
          type="search"
          placeholder="Submariner, 5711, Tank, F-91W…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <div aria-live="polite">
          {query.trim() && (
            <ul className="identify-list">
              {found.map((c) => (
                <li key={c.id}><button type="button" onClick={() => { if (state.step !== 'choose') { run.current++; setState({ step: 'idle' }) } setFamily(null); setQuery(''); choose(c.id) }}>
                  <span><strong>{c.identity.brand}</strong> {name(c)} <span className="micro dim">{c.identity.reference}</span></span>
                </button></li>
              ))}
              {!found.length && <li>No match in our register. <a href={`https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(query + ' watch')}`} target="_blank" rel="noreferrer">Search Wikipedia ↗</a></li>}
            </ul>
          )}
        </div>
      </div>

      {open && (
        <div className="identify-result">
          <div className={`identify-status${state.step === 'error' ? ' is-error' : ''}`} role="status" ref={status} tabIndex={-1}>
            <p>
              {state.step === 'working' && (state.share < 1
                ? `Getting the identifier ready… ${Math.round(state.share * 100)}%`
                : `Comparing with ${cards.length} watches…`)}
              {state.step === 'error' && state.message}
              {state.step === 'choose' && (card
                ? `Check the reference on your watch matches ${card.identity.reference}.`
                : state.watch
                  ? `Visual guesses from our ${cards.length} watches, often wrong on the exact model. Which is yours?`
                  : 'This does not look like a wristwatch. Try a straight, close photo of the dial, or search by name.')}
            </p>
            {state.step === 'working' && (
              <div className="identify-progress" aria-hidden="true">
                <span style={{ width: `${Math.max(4, Math.round(state.share * 100))}%` }} />
              </div>
            )}
            {state.step === 'error' && (
              <div className="identify-error-actions">
                <button type="button" className="btn" onClick={() => upload.current?.click()}>UPLOAD A PHOTO</button>
                <button type="button" className="btn secondary" onClick={() => search.current?.focus()}>SEARCH BY NAME</button>
              </div>
            )}
          </div>

          {state.step === 'choose' && state.watch && (card || family) && (
            <button type="button" className="btn secondary identify-back" onClick={() => { setFamily(null); choose(null); status.current?.focus() }}>← BACK TO MATCHES</button>
          )}

          {answered && state.watch && !family && (
            <>
              <ul className="identify-list">
                {state.families.slice(0, 6).map((f) => {
                  const lead = f.ids.map((id) => byId.get(id)!).find(photoOf) ?? byId.get(f.ids[0])!
                  return (
                    <li key={f.family}>
                      <button type="button" onClick={() => f.ids.length === 1 ? choose(f.ids[0]) : setFamily(f.ids)}>
                        {photoOf(lead) && <SafeThumb url={small(lead.media[0].url)} />}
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

          {answered && family && (
            <>
              <p className="identify-which" ref={which} tabIndex={-1}>Which reference? It is usually on the case back, the papers or between the lugs.</p>
              <ul className="identify-list">
                {family.map((id) => {
                  const c = byId.get(id)!
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => choose(id)}>
                        {photoOf(c) && <SafeThumb url={small(c.media[0].url)} />}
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
  // a frame late: arriving from another page, the app scrolls to the top first
  useEffect(() => { const f = requestAnimationFrame(() => { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: 'start' }) }); return () => cancelAnimationFrame(f) }, [c.id])
  const saved = useSaved()
  const { title: who, lines } = wearer(c)
  const facts = funFacts(c, cards)
  const { case: body, movement, produced } = c.identity

  const refPhoto = photoOf(c)

  return (
    <article className="identify-report">
      <header className={`identify-report-head${refPhoto ? ' has-photo' : ''}`}>
        {refPhoto && (
          <figure className="identify-report-media">
            <SafeThumb url={refPhoto.url} alt={`${c.identity.brand} ${name(c)}`} loading="eager" />
            <figcaption><Credit card={c} /></figcaption>
          </figure>
        )}
        <div className="identify-report-title">
          <h2 ref={title} tabIndex={-1}>{c.identity.brand} {name(c)}</h2>
          <p>{c.identity.one_liner}</p>
          <dl className="identify-spec-grid">
            <div><dt>Reference</dt><dd>{c.identity.reference}</dd></div>
            {widthOf(c) && <div><dt>Case</dt><dd>{widthOf(c)} MM · {body.material}</dd></div>}
            {!widthOf(c) && <div><dt>Case</dt><dd>{body.material}</dd></div>}
            <div><dt>Movement</dt><dd>{movement.type}</dd></div>
            <div><dt>Produced</dt><dd>{yearsLabel(produced)}</dd></div>
          </dl>
        </div>
      </header>
      <nav className="identify-jump" aria-label="In this report">
        {[['worth', 'Worth'], ['wearer', 'Who wears it'], ['facts', 'Fun facts'], ['notes', 'Collectors’ notes'], ['fit', 'Does it fit you']].map(([id, label]) =>
          (id !== 'notes' || c.narrative.collector_notes) && (id !== 'fit' || !pocket(c)) && <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>

      <div className="identify-columns identify-columns--main">
        <div className="identify-col-left">
          <section id="worth">
            <h3>What is it worth?</h3>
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
            <h3>Keep or sell?</h3>
            <p><strong>{verdict.title}.</strong> {verdict.why}</p>
            <p className="micro dim">A reading of the record, not financial advice. Condition, box and papers move the price, and we have not seen your watch.</p>
          </section>

          <section id="wearer">
            <h3>Who wears it?</h3>
            <p className="identify-figure">{who}</p>
            <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
            {c.screen_events.slice(0, 3).map((s) => (
              <p key={s.id}><strong>On screen · {s.title}{s.release_year ? ` (${s.release_year})` : ''}</strong> {s.identification === 'tentative' ? '(Tentative identification.) ' : ''}{s.description} <a href={s.source_url} target="_blank" rel="noreferrer">source ↗</a></p>
            ))}
            <p className="micro dim">Our reading of the specification, not a survey of owners.</p>
          </section>
        </div>

        <div className="identify-col-right">
          <section id="facts" className="identify-facts">
            <h3>Fun facts</h3>
            {facts.length > 0 && <ul>{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
            {c.narrative.story && <p>{c.narrative.story}</p>}
            {events.map((e) => (
              <div className="identify-event" key={e.description}>
                <span className="identify-event-year">{e.date.slice(0, 4)}{e.from.id !== c.id ? ` · ${e.from.identity.reference}` : ''}</span>
                <p>{e.description}{' '}
                  <a href={e.source_url} target="_blank" rel="noreferrer">source ↗</a>{e.source_gone && <span className="dim"> (that page no longer loads)</span>}</p>
              </div>
            ))}
            <Maker brand={c.identity.brand} />
          </section>

          {c.narrative.collector_notes && (
            <section id="notes">
              <h3>Collectors’ notes</h3>
              <p>{c.narrative.collector_notes}</p>
            </section>
          )}
        </div>
      </div>

      {!pocket(c) && <Fit card={c} cards={cards} />}
      <div className="identify-next">
        <button type="button" className="btn secondary" aria-pressed={saved.has(c.id)} onClick={() => saved.toggle(c.id)}>{saved.has(c.id) ? '★ SAVED' : '☆ SAVE IT'}</button>
        <Link className="btn secondary" to={`/w/${c.id}`}>FULL DOSSIER →</Link>
        <Link className="btn secondary" to={`/rehome?watch=${c.id}`}>PASS IT ON →</Link>
      </div>
    </article>
  )
}

const MARK: Record<Fits, string> = { yes: '✓', partly: '~', no: '✕', unknown: '?' }
const SAYS: Record<Fits, string> = { yes: 'Fits.', partly: 'Partly.', no: 'Does not fit.', unknown: 'Can’t tell.' }

/** four questions about the wearer, answered on this page and kept nowhere */
function Fit({ card, cards }: { card: Card; cards: Card[] }) {
  const [answers, setAnswers] = useState<Answers>({})
  const { readings, done, title } = fit(card, answers)
  const others = done && title !== 'It suits you' ? better(card, cards, answers) : []
  return (
    <section id="fit" className="identify-fit">
      <div className="identify-fit-head">
        <h3>Does it fit you?</h3>
        <p className="identify-figure" role="status">{title}</p>
      </div>
      <div className="identify-fit-grid">
        {QUESTIONS.map((q) => {
          const r = readings.find((x) => x.id === q.id)
          return (
            <fieldset key={q.id}>
              <legend>{q.ask}</legend>
              {q.options.map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name={`fit-${q.id}`} checked={answers[q.id] === value} onChange={() => setAnswers({ ...answers, [q.id]: value })} />
                  {label}
                </label>
              ))}
              {r && <p className={`identify-fits is-${r.fits}`}><strong><span aria-hidden="true">{MARK[r.fits]}</span> {SAYS[r.fits]}</strong> {r.why}</p>}
            </fieldset>
          )
        })}
      </div>
      {others.length > 0 && (
        <p className="identify-fit-alt">Closer to your answers: {others.map((o, i) => (
          <span key={o.id}>{i > 0 && ', '}<Link to={`/?watch=${o.id}`}>{o.identity.brand} {name(o)} {o.identity.reference}</Link></span>
        ))}.</p>
      )}
      <p className="micro dim">Rules of thumb over width, metal, movement and what it was built for. We hold no lug-to-lug length, so try it on. Your answers are not saved or sent.</p>
    </section>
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
    <details className="identify-maker">
      <summary>About {brand}</summary>
      <p>{text.extract} <span className="micro dim">From <a href={text.url} target="_blank" rel="noreferrer">Wikipedia</a>, CC BY-SA 4.0.</span></p>
    </details>
  )
}
