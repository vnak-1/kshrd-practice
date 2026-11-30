import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS } from './content'
import { hasNotes, noteSection, notesForTopic, sectionForSubtopic, topicsWithNotes } from './notes'

// These run against the real note files, not a fixture. The point of the
// lookup is to connect two separate files by hand-typed strings, and a
// fixture would only prove that the fixture agrees with itself.

describe('notes', () => {
  it('loads the topics that have note files', () => {
    const topics = topicsWithNotes()
    expect(topics.length).toBeGreaterThan(0)
    for (const topic of topics) expect(hasNotes(topic)).toBe(true)
  })

  it('has no notes for a topic with no file', () => {
    const covered = new Set(topicsWithNotes())
    if (covered.has('grammar')) return // notes were written since; nothing to check
    expect(notesForTopic('grammar')).toEqual([])
    expect(sectionForSubtopic('grammar', 'Articles')).toBeUndefined()
  })

  it('finds a section by its id and nothing by a made-up one', () => {
    const [first] = notesForTopic('javascript')
    expect(first).toBeDefined()
    expect(noteSection('javascript', first.id)?.title).toBe(first.title)
    expect(noteSection('javascript', 'no-such-section')).toBeUndefined()
  })

  it('points every covered subtopic at the section that claims it', () => {
    for (const topic of topicsWithNotes()) {
      for (const section of notesForTopic(topic)) {
        for (const name of section.covers) {
          expect(sectionForSubtopic(topic, name)?.id).toBe(section.id)
        }
      }
    }
  })

  it('never claims a subtopic that no question uses', () => {
    for (const topic of topicsWithNotes()) {
      const real = new Set(
        ALL_QUESTIONS.filter((q) => q.topic === topic).map((q) => q.subtopic),
      )
      for (const section of notesForTopic(topic)) {
        for (const name of section.covers) expect(real.has(name)).toBe(true)
      }
    }
  })
})
