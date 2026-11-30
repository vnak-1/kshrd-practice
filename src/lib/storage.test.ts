import { beforeEach, describe, expect, it } from 'vitest'
import {
  STORAGE_KEY,
  clearState,
  emptyState,
  loadState,
  parseState,
  saveState,
} from './storage'

beforeEach(() => {
  localStorage.clear()
})

describe('parseState', () => {
  it('gives an empty state for junk', () => {
    expect(parseState(null)).toEqual(emptyState())
    expect(parseState('hello')).toEqual(emptyState())
    expect(parseState(42)).toEqual(emptyState())
    expect(parseState([])).toEqual(emptyState())
  })

  it('throws away a save from an older version', () => {
    const old = { ...emptyState(), version: 0, flagged: ['q1'] }
    expect(parseState(old)).toEqual(emptyState())
  })

  it('keeps good stats', () => {
    const saved = {
      version: 1,
      stats: {
        q1: {
          seen: 3,
          correct: 2,
          wrong: 1,
          inMistakes: true,
          correctDays: ['2026-11-13'],
          lastDay: '2026-11-13',
        },
      },
      flagged: ['q2'],
      session: null,
      lastBackupAt: 123,
      daysPractised: ['2026-11-13'],
    }
    const out = parseState(saved)
    expect(out.stats.q1.seen).toBe(3)
    expect(out.stats.q1.inMistakes).toBe(true)
    expect(out.flagged).toEqual(['q2'])
    expect(out.daysPractised).toEqual(['2026-11-13'])
  })

  it('cleans up broken numbers instead of trusting them', () => {
    const saved = {
      version: 1,
      stats: { q1: { seen: -5, correct: 'two', wrong: NaN, correctDays: 'nope' } },
    }
    const out = parseState(saved)
    expect(out.stats.q1).toEqual({
      seen: 0,
      correct: 0,
      wrong: 0,
      inMistakes: false,
      correctDays: [],
      lastDay: '',
    })
  })

  it('throws away day strings that are not real dates', () => {
    const saved = { version: 1, daysPractised: ['2026-11-13', 'yesterday', 42, null] }
    expect(parseState(saved).daysPractised).toEqual(['2026-11-13'])
  })

  it('throws away a session that is missing its parts', () => {
    expect(parseState({ version: 1, session: { mode: 'learn' } }).session).toBeNull()
  })

  it('throws away a session with no source, which would crash the results page', () => {
    const broken = {
      mode: 'learn',
      ids: ['q1'],
      seed: 5,
      index: 0,
      picked: [null],
      checked: [false],
      startedAt: 1,
      limitMs: null,
      finished: false,
      // source is missing on purpose
    }
    expect(parseState({ version: 1, session: broken }).session).toBeNull()
  })

  it('throws away a session whose source kind is nonsense', () => {
    const session = {
      mode: 'learn',
      source: { kind: 'everything' },
      ids: ['q1'],
      seed: 5,
      index: 0,
      picked: [null],
      checked: [false],
      startedAt: 1,
      limitMs: null,
      finished: false,
    }
    expect(parseState({ version: 1, session }).session).toBeNull()
  })

  it('throws away a topic session with no topic name', () => {
    const session = {
      mode: 'learn',
      source: { kind: 'topic' },
      ids: ['q1'],
      seed: 5,
      index: 0,
      picked: [null],
      checked: [false],
      startedAt: 1,
      limitMs: null,
      finished: false,
    }
    expect(parseState({ version: 1, session }).session).toBeNull()
  })

  it('throws away a session with no finished flag', () => {
    const session = {
      mode: 'learn',
      source: { kind: 'mixed' },
      ids: ['q1'],
      seed: 5,
      index: 0,
      picked: [null],
      checked: [false],
      startedAt: 1,
      limitMs: null,
    }
    expect(parseState({ version: 1, session }).session).toBeNull()
  })

  it('keeps a whole session', () => {
    const session = {
      mode: 'timed',
      source: { kind: 'mixed' },
      ids: ['q1', 'q2'],
      seed: 5,
      index: 1,
      picked: [0, null],
      checked: [true, false],
      startedAt: 1_700_000_000_000,
      limitMs: 600_000,
      finished: false,
    }
    expect(parseState({ version: 1, session })?.session).toEqual(session)
  })
})

describe('saving and loading', () => {
  it('goes out and comes back the same', () => {
    const state = { ...emptyState(), flagged: ['q1'], daysPractised: ['2026-11-13'] }
    expect(saveState(state)).toBe(true)
    expect(loadState()).toEqual(state)
  })

  it('gives an empty state when nothing was ever saved', () => {
    expect(loadState()).toEqual(emptyState())
  })

  it('gives an empty state when the saved text is broken, instead of crashing', () => {
    localStorage.setItem(STORAGE_KEY, '{ this is not json')
    expect(loadState()).toEqual(emptyState())
  })

  it('clears everything', () => {
    saveState({ ...emptyState(), flagged: ['q1'] })
    clearState()
    expect(loadState()).toEqual(emptyState())
  })

  it('says false, and does not throw, when the browser blocks writing', () => {
    // Safari in private mode throws here. The app must survive it.
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    try {
      expect(saveState(emptyState())).toBe(false)
    } finally {
      Storage.prototype.setItem = real
    }
  })

  it('still loads, as empty, when the browser blocks reading', () => {
    const real = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new Error('SecurityError')
    }
    try {
      expect(loadState()).toEqual(emptyState())
    } finally {
      Storage.prototype.getItem = real
    }
  })
})

describe('a mock exam survives a reload', () => {
  // The app auto-updates and reloads itself on every deploy. If parseState
  // did not know the 'mock' source kind it would throw the whole session
  // away, and three hours of work with it.
  const halfDone = {
    mode: 'timed' as const,
    source: { kind: 'mock' as const },
    ids: ['a', 'b', 'c'],
    seed: 42,
    index: 1,
    picked: [0, null, null],
    checked: [false, false, false],
    startedAt: 1_700_000_000_000,
    limitMs: 180 * 60_000,
    finished: false,
  }

  it('keeps a mock session word for word', () => {
    const state = parseState({ ...emptyState(), session: halfDone })
    expect(state.session).toEqual(halfDone)
  })

  it('keeps the three-hour limit and where you had got to', () => {
    const state = parseState(JSON.parse(JSON.stringify({ ...emptyState(), session: halfDone })))
    expect(state.session?.limitMs).toBe(180 * 60_000)
    expect(state.session?.index).toBe(1)
    expect(state.session?.picked).toEqual([0, null, null])
    expect(state.session?.source.kind).toBe('mock')
  })

  it('still rejects a source kind that means nothing', () => {
    const state = parseState({
      ...emptyState(),
      session: { ...halfDone, source: { kind: 'nonsense' } },
    })
    expect(state.session).toBeNull()
  })
})

describe('an essay survives a reload', () => {
  // The app auto-updates and reloads itself on every deploy. A draft that
  // did not survive parseState would be lost mid-sentence, with no warning.
  const draft = {
    essayId: 'essay-why-this-scholarship',
    text: 'I want to join because\n\nI like building things.',
    startedAt: 1_700_000_000_000,
    limitMs: 30 * 60_000,
    finished: false,
    fromMock: false,
    checks: [],
  }

  it('keeps the draft word for word', () => {
    const state = parseState({ ...emptyState(), essay: draft })
    expect(state.essay).toEqual(draft)
  })

  it('survives being written out and read back as JSON', () => {
    const state = parseState(JSON.parse(JSON.stringify({ ...emptyState(), essay: draft })))
    expect(state.essay?.text).toBe(draft.text)
    expect(state.essay?.limitMs).toBe(30 * 60_000)
  })

  it('keeps the ticked self-checks', () => {
    const done = { ...draft, finished: true, checks: ['task', 'articles'] }
    const state = parseState({ ...emptyState(), essay: done })
    expect(state.essay?.checks).toEqual(['task', 'articles'])
  })

  it('keeps the list of prompts already written', () => {
    const state = parseState({ ...emptyState(), essaysDone: ['essay-a', 'essay-b'] })
    expect(state.essaysDone).toEqual(['essay-a', 'essay-b'])
  })
})

describe('a broken essay costs the essay and nothing else', () => {
  // Weeks of answers and stats sit in the same save. A bad essay field must
  // never take them with it.
  const stats = { q1: { seen: 3, correct: 2, wrong: 1, inMistakes: false, correctDays: [], lastDay: '2026-11-30' } }

  it('drops an essay with no text field', () => {
    const state = parseState({
      ...emptyState(),
      stats,
      essay: { essayId: 'essay-a', startedAt: 1, limitMs: null, finished: false, fromMock: false, checks: [] },
    })
    expect(state.essay).toBeNull()
    expect(state.stats.q1?.seen).toBe(3)
  })

  it('drops an essay whose checks are not strings', () => {
    const state = parseState({
      ...emptyState(),
      stats,
      essay: { essayId: 'essay-a', text: 'hi', startedAt: 1, limitMs: null, finished: false, fromMock: false, checks: [1, 2] },
    })
    expect(state.essay).toBeNull()
    expect(state.stats.q1?.correct).toBe(2)
  })

  it('drops junk in essaysDone but keeps the strings', () => {
    const state = parseState({ ...emptyState(), essaysDone: ['essay-a', 7, null, 'essay-b'] })
    expect(state.essaysDone).toEqual(['essay-a', 'essay-b'])
  })
})

describe('a save written before the writing step existed', () => {
  // Every phone running the app today has one of these. It must load with
  // nothing missing and nothing invented.
  const old = {
    version: 1,
    stats: {},
    flagged: ['q9'],
    session: null,
    lastBackupAt: null,
    daysPractised: ['2026-11-29'],
  }

  it('loads, with no essay and an empty written list', () => {
    const state = parseState(old)
    expect(state.essay).toBeNull()
    expect(state.essaysDone).toEqual([])
    expect(state.flagged).toEqual(['q9'])
    expect(state.daysPractised).toEqual(['2026-11-29'])
  })

  it('does not invent an essayId on an old session', () => {
    const session = {
      mode: 'timed' as const,
      source: { kind: 'mock' as const },
      ids: ['a'],
      seed: 1,
      index: 0,
      picked: [null],
      checked: [false],
      startedAt: 1,
      limitMs: 180 * 60_000,
      finished: false,
    }
    const state = parseState({ ...old, session })
    expect(state.session).toEqual(session)
    expect(state.session?.essayId).toBeUndefined()
  })

  it('throws away a junk essayId without losing the paper', () => {
    const session = {
      mode: 'timed' as const,
      source: { kind: 'mock' as const },
      ids: ['a', 'b'],
      seed: 1,
      index: 1,
      picked: [0, null],
      checked: [true, false],
      startedAt: 1,
      limitMs: 180 * 60_000,
      finished: false,
      essayId: 7,
    }
    const state = parseState({ ...old, session })
    expect(state.session?.ids).toEqual(['a', 'b'])
    expect(state.session?.index).toBe(1)
    expect(state.session?.essayId).toBeUndefined()
  })
})
