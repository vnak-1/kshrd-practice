import { Link } from 'react-router-dom'
import type { Question } from '../types'
import { sectionForSubtopic } from '../lib/notes'

/**
 * "Read about this" under an answer, pointing at the notes section that
 * explains the question's subtopic. Nothing is shown when no section claims
 * that subtopic, so the link never leads to a page that does not cover it.
 *
 * This lives outside `Feedback` on purpose: Feedback is rendered in a test
 * with no Router around it, and a <Link> there would throw. The pages, which
 * all sit inside the Router, pass this in.
 */
export function ReadAbout({ question }: { question: Question }) {
  const section = sectionForSubtopic(question.topic, question.subtopic)
  if (!section) return null
  return (
    <Link className="read-about" to={`/learn/${question.topic}/${section.id}`}>
      Read about {section.title.toLowerCase()}
    </Link>
  )
}
