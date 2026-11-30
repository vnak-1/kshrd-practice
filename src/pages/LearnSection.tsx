import { Link, useNavigate, useParams } from 'react-router-dom'
import { TOPICS } from '../types'
import type { Topic } from '../types'
import { notesForTopic } from '../lib/notes'
import { TOPIC_META } from '../lib/topics'
import { PageHeader } from '../components/PageHeader'
import { NoteBlocks } from '../components/NoteBlocks'
import { ChevronRight } from '../components/Icons'

/** One part of the reading, on its own screen. One screen per idea beats one
 *  long scroll: you can stop in the middle and know where you stopped. */
export function LearnSection() {
  const { topic, sectionId } = useParams<{ topic: string; sectionId: string }>()
  const navigate = useNavigate()
  const valid = TOPICS.includes(topic as Topic) ? (topic as Topic) : null
  const sections = valid ? notesForTopic(valid) : []
  const at = sections.findIndex((s) => s.id === sectionId)
  const section = at === -1 ? undefined : sections[at]

  if (!valid || !section) {
    return (
      <div className="stack">
        <PageHeader title="Not found" />
        <p className="sub">That page of notes does not exist.</p>
      </div>
    )
  }

  const next = sections[at + 1]

  return (
    <>
      <div className="stack">
        <PageHeader title={TOPIC_META[valid].label} backTo={`/learn/${valid}`} />

        <h2 className="note-title">{section.title}</h2>

        {/* The one line to carry into the exam. It comes first, so a second
            visit to this page costs five seconds, not five minutes. */}
        <p className="note-key">{section.key}</p>

        <NoteBlocks blocks={section.blocks} />

        <p className="sub note-step">
          Part {at + 1} of {sections.length}
        </p>

        {next ? (
          <Link className="tile" to={`/learn/${valid}/${next.id}`}>
            <span className="grow">
              <span className="meta">Next</span>
              <span className="name">{next.title}</span>
            </span>
            <ChevronRight className="arrow" />
          </Link>
        ) : null}
      </div>

      <div className="actionbar">
        <div>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => navigate(`/start/${valid}`)}
          >
            Practice this topic
          </button>
        </div>
      </div>
    </>
  )
}
