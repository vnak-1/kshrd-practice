import essayData from '../content/essays.json'
import type { Essay } from '../types'

// The English Writing section.
//
// THE ONE RULE HERE: nothing in this file marks an essay. The app has no AI
// and no network at runtime, so it cannot judge writing, and pretending to
// would be worse than saying nothing. What it CAN do, offline and for ever,
// is count. Every number below is a mechanical fact about the text — words,
// sentences, paragraphs — never a grade and never a percentage.

export const ALL_ESSAYS: Essay[] = essayData as Essay[]

export const ESSAY_BY_ID = new Map<string, Essay>(ALL_ESSAYS.map((e) => [e.id, e]))

/** The practice lengths offered on the start screen, in minutes. */
export const ESSAY_MINUTES = [20, 30, 40] as const

/**
 * Which of those buttons starts switched on for a prompt.
 *
 * The prompts carry their own suggested minutes, and some say 25, which is
 * not one of the three buttons. Without this, a 25-minute prompt showed
 * three buttons with none of them lit, so the screen looked broken and the
 * clock it would really use was a secret. The nearest button that is not
 * SHORTER is chosen, because being given too little time is the worse of
 * the two mistakes.
 */
export function defaultMinutes(suggested: number): number {
  const options = [...ESSAY_MINUTES].sort((a, b) => a - b)
  return options.find((n) => n >= suggested) ?? options[options.length - 1]
}

/**
 * The note that teaches this, so every essay screen can send the reader to
 * the same place instead of repeating the method.
 */
export const ESSAY_NOTE_PATH = '/learn/grammar/essay-structure'

/**
 * Words in the text.
 *
 * Splitting on whitespace, which is what a human counting would do. An em
 * dash with no spaces round it ("good—but") counts as one word, same as a
 * marker reading it would say. Empty text is 0, not 1, which a plain
 * `split(/\s+/).length` would wrongly give.
 */
export function wordCount(text: string): number {
  const trimmed = text.trim()
  if (trimmed === '') return 0
  return trimmed.split(/\s+/).length
}

/**
 * Sentences in the text.
 *
 * A sentence ends at . ! or ?, so "Mr. Sok" counts as two. That is a known
 * limit, and it is the right trade: every alternative needs a dictionary of
 * abbreviations, and the number is only ever shown as a rough measure.
 */
export function sentenceCount(text: string): number {
  const parts = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '')
  return parts.length
}

/** Blocks separated by a blank line. One block of text is one paragraph. */
export function paragraphCount(text: string): number {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '').length
}

/**
 * Words in the longest sentence.
 *
 * The notes say a very long sentence is what loses marks, so this is the one
 * measure that points at a specific thing to fix. It is not a score: 30 is
 * only "go and look at that one".
 */
export function longestSentenceWords(text: string): number {
  const sentences = text.split(/[.!?]+/)
  let longest = 0
  for (const sentence of sentences) {
    const n = wordCount(sentence)
    if (n > longest) longest = n
  }
  return longest
}

export interface EssayMeasures {
  words: number
  sentences: number
  paragraphs: number
  longestSentence: number
  /** Words per sentence, rounded. 0 when there are no sentences. */
  averageSentence: number
}

export function measure(text: string): EssayMeasures {
  const words = wordCount(text)
  const sentences = sentenceCount(text)
  return {
    words,
    sentences,
    paragraphs: paragraphCount(text),
    longestSentence: longestSentenceWords(text),
    averageSentence: sentences === 0 ? 0 : Math.round(words / sentences),
  }
}

/**
 * The self-check list.
 *
 * The four headings are the rubric from the build plan: task answered,
 * structure, grammar, vocabulary. The items under grammar are the four
 * checks from the `essay-structure` note in `grammar.json`, word for word
 * and in the same order, so there is ONE list of them in this project and
 * not two that can drift apart. If that note changes, change these too.
 *
 * Ticking a box stores nothing but the tick. There is no score, because a
 * writer ticking their own boxes is not marking.
 */
export interface SelfCheck {
  id: string
  heading: string
  ask: string
}

export const SELF_CHECKS: readonly SelfCheck[] = [
  {
    id: 'task',
    heading: 'Task answered',
    ask: 'Does the first paragraph state your answer to the question in one sentence?',
  },
  {
    id: 'structure',
    heading: 'Structure',
    ask: 'Does every paragraph start with a sentence saying what it is about, and does the last one repeat your position in different words?',
  },
  {
    id: 'agree',
    heading: 'Grammar 1',
    ask: 'Does every verb agree with its subject?',
  },
  {
    id: 'full',
    heading: 'Grammar 2',
    ask: 'Is every sentence a full sentence, with no comma splices?',
  },
  {
    id: 'tense',
    heading: 'Grammar 3',
    ask: 'Are the tenses consistent?',
  },
  {
    id: 'articles',
    heading: 'Grammar 4',
    ask: 'Are the articles there — a, an, the?',
  },
  {
    id: 'words',
    heading: 'Vocabulary',
    ask: 'Did you use joining phrases (however, for example, as a result), and did you avoid a long word where a short correct one would do?',
  },
] as const

/**
 * Which prompt to write next.
 *
 * Prompts you have already written go to the back, so the 30 are worked
 * through before any comes round again. `done` holds the ids already
 * written; the order inside a group is decided by `rand`, so two runs on an
 * empty history do not give the same prompt.
 */
export function pickEssayId(
  done: readonly string[],
  rand: () => number,
  exclude?: string,
): string | null {
  const pool = ALL_ESSAYS.filter((e) => e.id !== exclude)
  if (pool.length === 0) return ALL_ESSAYS[0]?.id ?? null
  const seen = new Set(done)
  const fresh = pool.filter((e) => !seen.has(e.id))
  const from = fresh.length > 0 ? fresh : pool
  return from[Math.floor(rand() * from.length)]?.id ?? from[0]?.id ?? null
}

/**
 * The text the "Copy for feedback" button puts on the clipboard.
 *
 * This app cannot mark writing, so the honest help it can give is to hand
 * the writer a ready-made request to paste into a chat that can. It carries
 * the prompt, the essay and what to ask for — and NOTHING about who wrote
 * it. No name, no school, no email: those are not in the app at all, and
 * must never be added to this string.
 */
export function feedbackText(essay: Essay, text: string): string {
  const m = measure(text)
  return [
    'I am practising for an English writing exam. Please mark this essay.',
    '',
    `The question was: ${essay.prompt}`,
    '',
    `I wrote ${m.words} words in ${m.sentences} sentence(s), ${m.paragraphs} paragraph(s).`,
    '',
    'Please tell me, in this order:',
    '1. Did I answer the question? Quote the sentence where I state my position.',
    '2. Is the structure clear? Name any paragraph holding more than one idea.',
    '3. Every grammar mistake, with the correction and a short reason.',
    '4. Three sentences you would rewrite, and your version of each.',
    'Do not rewrite the whole essay. I want to fix it myself.',
    '',
    '--- my essay ---',
    text,
  ].join('\n')
}

/**
 * Milliseconds left on an essay clock, or null when it has none.
 *
 * Worked out from the saved start time, never counted by a tick, because
 * iOS freezes JavaScript the moment the app goes to the background. A
 * 30-minute essay left running in a pocket must come back with the right
 * time on it.
 */
export function essayLeftMs(
  run: { startedAt: number; limitMs: number | null },
  now: number = Date.now(),
): number | null {
  if (run.limitMs === null) return null
  return Math.max(0, run.startedAt + run.limitMs - now)
}
