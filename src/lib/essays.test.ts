import { describe, expect, it } from 'vitest'
import grammarNotes from '../content/notes/grammar.json'
import {
  ALL_ESSAYS,
  ESSAY_BY_ID,
  ESSAY_MINUTES,
  SELF_CHECKS,
  defaultMinutes,
  essayLeftMs,
  feedbackText,
  longestSentenceWords,
  measure,
  paragraphCount,
  pickEssayId,
  sentenceCount,
  wordCount,
} from './essays'

describe('wordCount', () => {
  // The count is shown while typing and is the one number the writer
  // watches, so an off-by-one on an empty box would be visible every time.
  it('is 0 for nothing, whitespace or newlines', () => {
    expect(wordCount('')).toBe(0)
    expect(wordCount('   ')).toBe(0)
    expect(wordCount('\n\n  \t ')).toBe(0)
  })

  it('counts words however they are spaced', () => {
    expect(wordCount('one')).toBe(1)
    expect(wordCount('  one   two  ')).toBe(2)
    expect(wordCount('one\ntwo\n\nthree')).toBe(3)
    expect(wordCount('one\ttwo')).toBe(2)
  })

  it('counts punctuation as part of its word', () => {
    expect(wordCount('I agree, strongly.')).toBe(3)
  })
})

describe('sentenceCount', () => {
  it('counts full stops, question marks and exclamation marks', () => {
    expect(sentenceCount('One. Two? Three!')).toBe(3)
  })

  it('does not count a trailing stop as an extra sentence', () => {
    expect(sentenceCount('Only one.')).toBe(1)
    expect(sentenceCount('Only one')).toBe(1)
  })

  it('treats a run of marks as one ending', () => {
    expect(sentenceCount('Really?! Yes.')).toBe(2)
  })

  it('is 0 for an empty box', () => {
    expect(sentenceCount('')).toBe(0)
    expect(sentenceCount('...')).toBe(0)
  })
})

describe('paragraphCount', () => {
  it('splits on a blank line, not on every newline', () => {
    expect(paragraphCount('a\nb')).toBe(1)
    expect(paragraphCount('a\n\nb')).toBe(2)
    expect(paragraphCount('a\n\n\n\nb')).toBe(2)
  })

  it('ignores blank lines at the ends', () => {
    expect(paragraphCount('\n\na\n\n')).toBe(1)
    expect(paragraphCount('')).toBe(0)
  })
})

describe('longestSentenceWords', () => {
  // The notes name the very long sentence as the thing that loses marks, so
  // this is the one measure that points at something to go and fix.
  it('finds the longest, wherever it sits', () => {
    expect(longestSentenceWords('Short. One two three four five. Mid two.')).toBe(5)
  })

  it('is 0 when nothing is written', () => {
    expect(longestSentenceWords('')).toBe(0)
  })
})

describe('measure', () => {
  it('reports the average sentence length, rounded', () => {
    // 9 words over 2 sentences = 4.5, which rounds to 5.
    const m = measure('One two three four. Five six seven eight nine.')
    expect(m.words).toBe(9)
    expect(m.sentences).toBe(2)
    expect(m.averageSentence).toBe(5)
  })

  it('never divides by zero', () => {
    const m = measure('')
    expect(m).toEqual({
      words: 0,
      sentences: 0,
      paragraphs: 0,
      longestSentence: 0,
      averageSentence: 0,
    })
  })
})

describe('essayLeftMs', () => {
  // Worked out from the saved start time, because iOS freezes JavaScript in
  // the background. A ticking counter would come back minutes wrong.
  const run = { startedAt: 1_000_000, limitMs: 30 * 60_000 }

  it('counts down from the saved start time', () => {
    expect(essayLeftMs(run, 1_000_000)).toBe(30 * 60_000)
    expect(essayLeftMs(run, 1_000_000 + 60_000)).toBe(29 * 60_000)
  })

  it('never goes below zero', () => {
    expect(essayLeftMs(run, 1_000_000 + 999 * 60_000)).toBe(0)
  })

  it('gives null when there is no clock', () => {
    expect(essayLeftMs({ startedAt: 1_000_000, limitMs: null }, 2_000_000)).toBeNull()
  })
})

describe('pickEssayId', () => {
  const first = () => 0

  it('offers a prompt that has not been written yet', () => {
    const done = ALL_ESSAYS.slice(0, 5).map((e) => e.id)
    const picked = pickEssayId(done, first)
    expect(done).not.toContain(picked)
  })

  it('starts the 30 again once every one is written', () => {
    const done = ALL_ESSAYS.map((e) => e.id)
    const picked = pickEssayId(done, first)
    expect(picked).not.toBeNull()
    expect(ESSAY_BY_ID.has(picked as string)).toBe(true)
  })

  it('never offers the prompt it was told to skip', () => {
    // "Another question" must actually change the question on screen.
    const skip = ALL_ESSAYS[0].id
    for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
      expect(pickEssayId([], () => r, skip)).not.toBe(skip)
    }
  })
})

describe('feedbackText', () => {
  const essay = ALL_ESSAYS[0]

  it('carries the question and the essay', () => {
    const text = feedbackText(essay, 'My essay. Two sentences here.')
    expect(text).toContain(essay.prompt)
    expect(text).toContain('My essay. Two sentences here.')
  })

  // The clipboard is the one place in the app where text leaves it. This app
  // holds no name, school or email, and this string must never gain one.
  it('says nothing about who wrote it', () => {
    const text = feedbackText(essay, 'Hello.')
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/)
    expect(text).not.toMatch(/\b\d{7}\b/)
    expect(text.toLowerCase()).not.toContain('my name')
  })

  it('asks for corrections, not a rewrite', () => {
    const text = feedbackText(essay, 'Hello.')
    expect(text).toContain('Do not rewrite the whole essay')
  })
})

describe('the prompt file itself', () => {
  it('holds 30 prompts, each with a different id', () => {
    expect(ALL_ESSAYS.length).toBe(30)
    expect(ESSAY_BY_ID.size).toBe(30)
  })
})

describe('the self-check list', () => {
  // The four grammar checks exist in two places: this list, and the
  // essay-structure note the app tells the reader to go and study. If they
  // ever drift apart the app teaches one thing and checks another. The note
  // is the source, so this test reads it.
  const note = (grammarNotes.sections as { id: string; blocks: { kind: string }[] }[]).find(
    (s) => s.id === 'essay-structure',
  )

  it('is still in the grammar notes', () => {
    expect(note).toBeDefined()
  })

  it('asks the same four grammar things the notes teach', () => {
    const prose = (note?.blocks ?? [])
      .map((b) => JSON.stringify(b))
      .join(' ')
      .toLowerCase()
    for (const phrase of [
      'agree with its subject',
      'comma splice',
      'the tenses consistent',
      'articles',
    ]) {
      expect(prose).toContain(phrase)
    }

    const asks = SELF_CHECKS.map((c) => c.ask.toLowerCase()).join(' ')
    expect(asks).toContain('agree with its subject')
    expect(asks).toContain('comma splice')
    expect(asks).toContain('the tenses consistent')
    expect(asks).toContain('articles')
  })

  it('gives no score, only questions', () => {
    // Every item is a question the writer answers for themselves. The moment
    // one becomes a statement, the list starts reading like a mark scheme.
    for (const check of SELF_CHECKS) {
      expect(check.ask.endsWith('?')).toBe(true)
      expect(check.id).not.toBe('')
    }
  })
})

describe('defaultMinutes', () => {
  // Some prompts suggest 25 minutes, which is not one of the three buttons.
  // Before this, those prompts showed three buttons with none lit.
  it('lights a button for every prompt in the file', () => {
    for (const essay of ALL_ESSAYS) {
      expect(ESSAY_MINUTES).toContain(defaultMinutes(essay.minutes))
    }
  })

  it('keeps a length that is already offered', () => {
    expect(defaultMinutes(20)).toBe(20)
    expect(defaultMinutes(30)).toBe(30)
    expect(defaultMinutes(40)).toBe(40)
  })

  it('rounds up, never down, so nobody is given less time than asked', () => {
    expect(defaultMinutes(25)).toBe(30)
    expect(defaultMinutes(21)).toBe(30)
    expect(defaultMinutes(5)).toBe(20)
  })

  it('falls back to the longest when the ask is over them all', () => {
    expect(defaultMinutes(90)).toBe(40)
  })
})
