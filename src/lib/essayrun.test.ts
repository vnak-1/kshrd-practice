import { beforeEach, describe, expect, it } from 'vitest'
import { ALL_ESSAYS, ESSAY_BY_ID } from './essays'
import {
  clearEssay,
  finishEssay,
  saveEssayDraft,
  startEssay,
  startMock,
  toggleEssayCheck,
} from './start'
import { getState, resetAll } from './store'

// The essay slot, driven the way the screens drive it. These run against the
// real store, because the bug that matters here is "the draft was not saved",
// which only shows up on the way through the store.

const FIRST = ALL_ESSAYS[0].id
const SECOND = ALL_ESSAYS[1].id

describe('the essay slot', () => {
  beforeEach(() => {
    resetAll()
  })

  it('starts empty', () => {
    expect(getState().essay).toBeNull()
    expect(getState().essaysDone).toEqual([])
  })

  it('starts an essay with an empty draft and a clock', () => {
    startEssay({ essayId: FIRST, limitMs: 30 * 60_000, now: 1_000 })
    const run = getState().essay
    expect(run?.essayId).toBe(FIRST)
    expect(run?.text).toBe('')
    expect(run?.startedAt).toBe(1_000)
    expect(run?.limitMs).toBe(30 * 60_000)
    expect(run?.finished).toBe(false)
    expect(run?.fromMock).toBe(false)
  })

  it('marks a mock essay as coming from the mock, and takes no clock', () => {
    // No clock is what the mock gives when its own three hours have run out.
    startEssay({ essayId: FIRST, limitMs: null, fromMock: true })
    expect(getState().essay?.fromMock).toBe(true)
    expect(getState().essay?.limitMs).toBeNull()
  })

  it('saves the draft', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    saveEssayDraft('First line.')
    expect(getState().essay?.text).toBe('First line.')
    saveEssayDraft('First line.\n\nSecond paragraph.')
    expect(getState().essay?.text).toBe('First line.\n\nSecond paragraph.')
  })

  it('does not touch the state when the draft has not changed', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    saveEssayDraft('same')
    const before = getState()
    saveEssayDraft('same')
    // Same object, so no re-render. The save runs on a timer every time
    // typing pauses, so an unchanged draft must cost nothing.
    expect(getState()).toBe(before)
  })

  it('will not change a draft that is already handed in', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('What I wrote.')
    saveEssayDraft('a late edit')
    expect(getState().essay?.text).toBe('What I wrote.')
  })

  it('hands in and remembers the prompt was written', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('A real essay, written out.')
    expect(getState().essay?.finished).toBe(true)
    expect(getState().essay?.text).toBe('A real essay, written out.')
    expect(getState().essaysDone).toEqual([FIRST])
  })

  // A blank hand-in is a skip. If a skip used up the prompt, one of the 30
  // would go back in the pile having never been tried.
  it('does not use up a prompt that was handed in blank', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('   \n ')
    expect(getState().essay?.finished).toBe(true)
    expect(getState().essaysDone).toEqual([])
  })

  it('lists a prompt once, however many times it is written', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('one')
    clearEssay()
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('two')
    expect(getState().essaysDone).toEqual([FIRST])
  })

  it('builds up the written list across prompts', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('one')
    clearEssay()
    startEssay({ essayId: SECOND, limitMs: null })
    finishEssay('two')
    expect(getState().essaysDone).toEqual([FIRST, SECOND])
  })

  it('ticks and unticks a self-check', () => {
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('something')
    toggleEssayCheck('task')
    toggleEssayCheck('articles')
    expect(getState().essay?.checks).toEqual(['task', 'articles'])
    toggleEssayCheck('task')
    expect(getState().essay?.checks).toEqual(['articles'])
  })

  it('keeps the written list when the slot is cleared', () => {
    // Clearing frees the slot for the next essay. It must not forget which
    // prompts have been used, or the same ones would come round again.
    startEssay({ essayId: FIRST, limitMs: null })
    finishEssay('written')
    clearEssay()
    expect(getState().essay).toBeNull()
    expect(getState().essaysDone).toEqual([FIRST])
  })
})

describe('a mock paper carries its writing question', () => {
  beforeEach(() => {
    resetAll()
  })

  it('chooses a real prompt when the paper is set', () => {
    startMock(10)
    const id = getState().session?.essayId
    expect(typeof id).toBe('string')
    expect(ESSAY_BY_ID.has(id as string)).toBe(true)
  })

  // Seeing the essay question during the multiple choice would let you plan
  // it while answering, which the real exam will not. Nothing starts writing
  // until the paper is handed in, so the slot stays empty.
  it('does not start the essay until the paper is handed in', () => {
    startMock(10)
    expect(getState().essay).toBeNull()
  })

  it('offers a prompt that has not been written before', () => {
    startEssay({ essayId: ALL_ESSAYS[0].id, limitMs: null })
    finishEssay('written already')
    clearEssay()
    for (let i = 0; i < 20; i += 1) {
      startMock(10)
      expect(getState().session?.essayId).not.toBe(ALL_ESSAYS[0].id)
    }
  })
})
