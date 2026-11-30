import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_ESSAYS } from '../lib/essays'
import { startEssay } from '../lib/start'
import { getState, resetAll } from '../lib/store'
import { EssayWrite } from './EssayWrite'

// The one bug that would really hurt here is a lost draft. The app has no
// Save button: typing is the save. So these tests are mostly about proving
// the text reaches storage without one.

const ESSAY = ALL_ESSAYS[0]

function show() {
  return render(
    <MemoryRouter>
      <EssayWrite />
    </MemoryRouter>,
  )
}

function type(value: string) {
  fireEvent.change(screen.getByLabelText('Your essay'), { target: { value } })
}

describe('EssayWrite', () => {
  beforeEach(() => {
    resetAll()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('says so when there is no essay in progress', () => {
    show()
    expect(screen.getByText('There is no essay in progress.')).toBeInTheDocument()
  })

  it('shows the question and the empty word count', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    expect(screen.getByText(ESSAY.prompt)).toBeInTheDocument()
    expect(screen.getByText(`0 words of about ${ESSAY.minWords}`)).toBeInTheDocument()
  })

  it('counts the words as they are typed', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    type('One two three')
    expect(screen.getByText(`3 words of about ${ESSAY.minWords}`)).toBeInTheDocument()
  })

  it('saves the draft shortly after typing stops', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    type('My first sentence.')
    // Not yet: the save waits, so a whole essay is not written letter by
    // letter through the store.
    expect(getState().essay?.text).toBe('')
    act(() => {
      vi.advanceTimersByTime(800)
    })
    expect(getState().essay?.text).toBe('My first sentence.')
  })

  it('saves at once when the page is hidden', () => {
    // iOS kills a background tab with no warning, and the delay above would
    // still be waiting when it happens.
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    type('Written but not yet saved.')
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(getState().essay?.text).toBe('Written but not yet saved.')
  })

  it('saves when you walk away to another screen', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    const view = show()
    type('Half a thought')
    act(() => {
      view.unmount()
    })
    expect(getState().essay?.text).toBe('Half a thought')
  })

  it('asks before handing in, and hands in what is on screen', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    type('My whole essay, such as it is.')
    fireEvent.click(screen.getByRole('button', { name: 'Hand it in' }))
    expect(screen.getByText(/You cannot carry on after this/)).toBeInTheDocument()
    // Still open until the second tap, so one mis-tap cannot end the essay.
    expect(getState().essay?.finished).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Hand it in' }))
    expect(getState().essay?.finished).toBe(true)
    expect(getState().essay?.text).toBe('My whole essay, such as it is.')
  })

  it('lets you go back to writing instead', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Hand it in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Keep writing' }))
    expect(getState().essay?.finished).toBe(false)
    expect(screen.getByLabelText('Your essay')).toBeInTheDocument()
  })

  it('warns that a blank hand-in is blank', () => {
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Hand it in' }))
    expect(screen.getByText('Nothing written. Hand in a blank page?')).toBeInTheDocument()
  })

  it('hands itself in when the clock runs out', () => {
    // The clock is worked out from the saved start time, so moving the wall
    // clock forward is what a real timeout looks like.
    const start = Date.now()
    startEssay({ essayId: ESSAY.id, limitMs: 60_000, now: start })
    show()
    type('As far as I got.')
    act(() => {
      vi.setSystemTime(start + 61_000)
      vi.advanceTimersByTime(1_500)
    })
    expect(getState().essay?.finished).toBe(true)
    expect(getState().essay?.text).toBe('As far as I got.')
  })

  it('shows no clock, and says why, when the mock had no time left', () => {
    startEssay({ essayId: ESSAY.id, limitMs: null, fromMock: true })
    show()
    expect(screen.getByText(/this part has no clock/)).toBeInTheDocument()
  })

  it('does not correct the English being practised', () => {
    // iOS autocorrect would quietly fix the very mistakes this exercise
    // exists to find.
    startEssay({ essayId: ESSAY.id, limitMs: 30 * 60_000 })
    show()
    const box = screen.getByLabelText('Your essay')
    expect(box).toHaveAttribute('spellcheck', 'false')
    expect(box).toHaveAttribute('autocorrect', 'off')
  })
})
