import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CHAPTERS, LESSONS } from '../lib/lessons.ts'
import type { Card } from '../lib/data.ts'
import './lessons.css'

function QuestionThumb({ url }: { url?: string }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!url || failed === url) return null
  return <img src={url} alt="" loading="lazy" decoding="async" width={72} height={88} onError={() => setFailed(url)} />
}

/** The twelve questions as one ruled ledger: a row per chapter. */
export default function QuestionIndex({ cards, photos = false }: { cards: Card[]; photos?: boolean }) {
  return (
    <div className="qx">
      {CHAPTERS.map((chapter) => (
        <section className="qx-row" key={chapter} aria-label={chapter}>
          <h2 className="qx-chapter mono">{chapter}</h2>
          {LESSONS.map((l, i) => {
            if (l.chapter !== chapter) return null
            const c = cards.find((x) => x.id === l.watch)
            const m = photos ? c?.media[0] : undefined
            return (
              <Link className="qx-cell" to={`/w/${l.watch}#lesson`} key={l.id}>
                <span className="qx-text">
                  <span className="qx-num mono">{String(i + 1).padStart(2, '0')}</span>
                  <span className="qx-q">{l.question}</span>
                  {c && <span className="qx-watch mono">{c.identity.brand} · {c.identity.name}</span>}
                </span>
                {m && <QuestionThumb url={m.url} />}
              </Link>
            )
          })}
        </section>
      ))}
    </div>
  )
}
