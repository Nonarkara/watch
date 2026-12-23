// Twelve questions about time, each answered by one watch on the register.
// Every fact names a source and a short quote; scripts/verify_lessons.mjs
// checks the quote is on the page.
import doc from '../../data/shared/lessons.json'

export interface Source { name: string; url: string; quote: string }
export interface Lesson {
  id: string
  chapter: string
  question: string
  watch: string
  answer: string
  look: string[]
  facts: { text: string; source: Source }[]
  myth: { claim: string; record: string; source: Source } | null
  think: string
}

export const LESSONS: Lesson[] = doc.lessons
export const CHAPTERS = [...new Set(LESSONS.map((l) => l.chapter))]
export const lessonIndex = (watchId: string) => LESSONS.findIndex((l) => l.watch === watchId)
