import QuestionIndex from '../components/QuestionIndex.tsx'
import { useDataset } from '../lib/dataset-context.ts'

export default function Learn() {
  const data = useDataset()
  if (!data) return <p className="boot mono">LOADING…</p>
  return (
    <>
      <header className="learn-head">
        <p className="eyebrow">LEARN · TIME AND WATCHES</p>
        <h1 className="pagetitle">Twelve questions about time.</h1>
        <p>
          One watch on the register answers each. You see what to look for on it,
          what the sources show, what is easy to assume, and the part that
          stays open. Start at 01 or anywhere.
        </p>
      </header>
      <QuestionIndex cards={data.cards} photos />
    </>
  )
}
