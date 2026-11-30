import type { NoteSection, Topic, TopicNotes } from '../types'
import { TOPICS } from '../types'

// Every JSON file in src/content/notes is picked up automatically, the same
// way questions are. To write notes for a topic later: drop in <topic>.json.
// No code change is needed.
const modules = import.meta.glob<TopicNotes>('../content/notes/*.json', {
  eager: true,
  import: 'default',
})

const byTopic = new Map<Topic, NoteSection[]>()
for (const path of Object.keys(modules).sort()) {
  const file = modules[path]
  if (!file || !Array.isArray(file.sections)) continue
  byTopic.set(file.topic, file.sections)
}

export function notesForTopic(topic: Topic): NoteSection[] {
  return byTopic.get(topic) ?? []
}

export function hasNotes(topic: Topic): boolean {
  return notesForTopic(topic).length > 0
}

export function topicsWithNotes(): Topic[] {
  return TOPICS.filter(hasNotes)
}

export function noteSection(topic: Topic, id: string): NoteSection | undefined {
  return notesForTopic(topic).find((s) => s.id === id)
}

/**
 * The section that explains a question's subtopic, if one claims it.
 * This is what turns a wrong answer into a link to the reading.
 */
export function sectionForSubtopic(topic: Topic, subtopic: string): NoteSection | undefined {
  return notesForTopic(topic).find((s) => s.covers.includes(subtopic))
}
