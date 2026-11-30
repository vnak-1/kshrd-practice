import { Link, useNavigate, useParams } from 'react-router-dom'
import { TOPICS } from '../types'
import type { Topic } from '../types'
import { notesForTopic } from '../lib/notes'
import { topicCount } from '../lib/content'
import { TOPIC_META } from '../lib/topics'
import { PageHeader } from '../components/PageHeader'
import { ChevronRight } from '../components/Icons'

/** The section list for one topic: what there is to read, and the one line
 *  to remember from each part. */
export function Learn() {
  const { topic } = useParams<{ topic: string }>()
  const navigate = useNavigate()
  const valid = TOPICS.includes(topic as Topic) ? (topic as Topic) : null

  if (!valid) {
    return (
      <div className="stack">
        <PageHeader title="Not found" />
        <p className="sub">That topic does not exist.</p>
      </div>
    )
  }

  const meta = TOPIC_META[valid]
  const sections = notesForTopic(valid)
  const questions = topicCount(valid)

  if (sections.length === 0) {
    return (
      <div className="stack">
        <PageHeader title={meta.label} />
        <div className="card">
          <div className="empty">
            <div className="big">📖</div>
            <p>No notes are written for this topic yet.</p>
            <Link className="btn btn-primary" to={`/start/${valid}`}>
              Practice it instead
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="stack">
        <PageHeader title={meta.label} />
        <p className="sub">
          {sections.length} part{sections.length === 1 ? '' : 's'} to read. Then{' '}
          {questions} question{questions === 1 ? '' : 's'} to try.
        </p>

        {sections.map((section, i) => (
          <Link className="tile" key={section.id} to={`/learn/${valid}/${section.id}`}>
            <span className="grow">
              <span className="name">
                <span className="note-num">{i + 1}</span>
                {section.title}
              </span>
              <span className="meta">{section.key}</span>
            </span>
            <ChevronRight className="arrow" />
          </Link>
        ))}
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
