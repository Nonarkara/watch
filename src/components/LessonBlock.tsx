import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LESSONS, type Source } from '../lib/lessons.ts'
import './lessons.css'

const Src = ({ s }: { s: Source }) => (
  <a className="ls-src mono" href={s.url} target="_blank" rel="noreferrer">{s.name} ↗</a>
)

/** One lesson on its watch's dossier: the question, what to look at, what the
 *  sources show, what is commonly said, and the part left open. */
export default function LessonBlock({ index }: { index: number }) {
  const l = LESSONS[index]
  const prev = LESSONS[index - 1]
  const next = LESSONS[index + 1]
  const { pathname, hash } = useLocation()
  // Arriving from a question: show it, not the top of the dossier.
  useEffect(() => {
    if (hash === '#lesson') document.getElementById('lesson')?.scrollIntoView()
  }, [pathname, hash])
  return (
    <section className="ls" id="lesson" aria-labelledby="lesson-q">
      <p className="ls-kicker mono">
        <Link to="/learn">QUESTION {index + 1} OF {LESSONS.length}</Link> · {l.chapter.toUpperCase()}
      </p>
      <h2 className="ls-q" id="lesson-q">{l.question}</h2>
      <p className="ls-answer">{l.answer}</p>

      <div className="ls-cols">
        <div>
          <h3 className="ls-h mono">What to look for</h3>
          <ol className="ls-look">{l.look.map((x) => <li key={x}>{x}</li>)}</ol>
          {l.myth && (
            <div className="ls-myth">
              <h3 className="ls-h mono">Easy to assume</h3>
              <p>{l.myth.claim}</p>
              <h3 className="ls-h mono">What the source shows</h3>
              <p>{l.myth.record} <Src s={l.myth.source} /></p>
            </div>
          )}
        </div>
        <div>
          <h3 className="ls-h mono">What is known</h3>
          <ul className="ls-facts">
            {l.facts.map((f) => <li key={f.text}>{f.text} <Src s={f.source} /></li>)}
          </ul>
        </div>
      </div>

      <p className="ls-think"><span className="ls-h mono">Left open</span> {l.think}</p>

      <nav className="ls-nav" aria-label="More questions">
        {prev ? <Link to={`/w/${prev.watch}#lesson`}><span className="mono">← PREVIOUS</span> {prev.question}</Link>
          : <Link to="/learn"><span className="mono">← ALL QUESTIONS</span></Link>}
        {next ? <Link to={`/w/${next.watch}#lesson`}><span className="mono">NEXT →</span> {next.question}</Link>
          : <Link to="/learn"><span className="mono">ALL QUESTIONS →</span></Link>}
      </nav>
    </section>
  )
}
