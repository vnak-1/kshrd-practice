import type { Question } from '../types'
import { ALL_QUESTIONS, lookup, questionsForTopic } from './content'
import { pickEssayId } from './essays'
import { mistakeIds } from './progress'
import { DEFAULT_MOCK_SIZE, MOCK_MINUTES, drawMock } from './mock'
import { buildSession } from './session'
import { makeRandom, newSeed } from './shuffle'
import type { AppState, SessionMode, SessionSource } from './storage'
import { update } from './store'

/** The questions a set of this kind can draw from. */
export function poolFor(source: SessionSource, state: AppState): Question[] {
  if (source.kind === 'topic') return questionsForTopic(source.topic)
  if (source.kind === 'mistakes') return lookup(mistakeIds(state))
  // 'mixed' and 'mock' both draw from everything. A mock then picks by
  // section inside startMock, rather than taking a flat random sample.
  return ALL_QUESTIONS
}

/**
 * Puts a new set in the saved state. The caller then goes to /session.
 * Does nothing when there are no questions to draw from.
 */
/**
 * Puts a full mock exam in the saved state.
 *
 * Unlike a normal set this draws by section, so the paper is laid out
 * aptitude first, then technical, then English, with each section spread
 * across its topics. Always three hours, always timed, so the answers only
 * appear at the end.
 */
export function startMock(size: number = DEFAULT_MOCK_SIZE): void {
  update((s) => {
    if (ALL_QUESTIONS.length === 0) return s
    const seed = newSeed()
    const picked = drawMock({
      pool: ALL_QUESTIONS,
      size,
      rand: makeRandom(seed),
      seen: s.stats,
    })
    if (picked.length === 0) return s
    // The paper's last step is the English essay. The prompt is chosen now,
    // from the same seed, so it cannot change while the paper is being sat.
    // It is NOT shown on the start screen: seeing the question early would
    // let you plan the essay during the multiple choice, which the real
    // exam will not.
    const essayId = pickEssayId(s.essaysDone, makeRandom((seed ^ 0x5bf03635) >>> 0))
    return {
      ...s,
      // The slot is emptied HERE, not at hand-in three hours later. Two
      // reasons. A leftover essay from an earlier paper would otherwise be
      // shown on this paper's results as if it belonged to it. And the
      // warning on the start screen, "starting will drop what you have not
      // finished", has to be true at the moment it is shown.
      essay: null,
      session: {
        mode: 'timed',
        source: { kind: 'mock' },
        essayId,
        ids: picked.map((q) => q.id),
        seed,
        index: 0,
        picked: picked.map(() => null),
        checked: picked.map(() => false),
        startedAt: Date.now(),
        limitMs: MOCK_MINUTES * 60_000,
        finished: false,
      },
    }
  })
}

export function startSet(opts: {
  source: SessionSource
  mode: SessionMode
  size: number
  minutes?: number
}): void {
  update((s) => {
    const pool = poolFor(opts.source, s)
    if (pool.length === 0) return s
    return {
      ...s,
      session: buildSession({
        mode: opts.mode,
        source: opts.source,
        pool,
        size: opts.size,
        minutes: opts.minutes,
        seen: s.stats,
      }),
    }
  })
}

// ---------------------------------------------------------------- essays
//
// The English Writing step. Starting, saving and finishing an essay all go
// through here, so there is one essay slot in the state whether the essay
// came from a mock paper or from plain practice.

/**
 * Begins an essay. Replaces whatever was in the essay slot, so the caller
 * must ask first if the old one was unfinished.
 *
 * `limitMs` of null means no clock: that is what a mock gives when its own
 * three hours have already run out, and the writer is told so rather than
 * being blocked from practising.
 */
export function startEssay(opts: {
  essayId: string
  limitMs: number | null
  fromMock?: boolean
  now?: number
}): void {
  update((s) => ({
    ...s,
    essay: {
      essayId: opts.essayId,
      text: '',
      startedAt: opts.now ?? Date.now(),
      limitMs: opts.limitMs,
      finished: false,
      fromMock: opts.fromMock === true,
      checks: [],
    },
  }))
}

/** Saves the draft. Called on a debounce, never on every keystroke. */
export function saveEssayDraft(text: string): void {
  update((s) => {
    if (!s.essay || s.essay.finished) return s
    if (s.essay.text === text) return s
    return { ...s, essay: { ...s.essay, text } }
  })
}

/**
 * Hands the essay in.
 *
 * A prompt only joins `essaysDone` when something was actually written. A
 * blank hand-in is a skip, and a skip must not use up one of the 30
 * prompts: it would come round again months later having never been tried.
 */
export function finishEssay(text: string): void {
  update((s) => {
    if (!s.essay || s.essay.finished) return s
    const wrote = text.trim() !== ''
    const done =
      wrote && !s.essaysDone.includes(s.essay.essayId)
        ? [...s.essaysDone, s.essay.essayId]
        : s.essaysDone
    return { ...s, essay: { ...s.essay, text, finished: true }, essaysDone: done }
  })
}

/** Ticks or unticks one self-check box on a finished essay. */
export function toggleEssayCheck(id: string): void {
  update((s) => {
    if (!s.essay) return s
    const on = s.essay.checks.includes(id)
    return {
      ...s,
      essay: {
        ...s.essay,
        checks: on ? s.essay.checks.filter((c) => c !== id) : [...s.essay.checks, id],
      },
    }
  })
}

/** Clears the essay slot, so the start screen offers a fresh prompt. */
export function clearEssay(): void {
  update((s) => (s.essay === null ? s : { ...s, essay: null }))
}
