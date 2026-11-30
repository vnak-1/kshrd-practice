import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ALL_QUESTIONS, lookup, topicCount } from '../lib/content'
import { wordCount } from '../lib/essays'
import { TOPIC_META } from '../lib/topics'
import { daysUntilExam, EXAM_DATE, today } from '../lib/countdown'
import { weekFor } from '../lib/plan'
import { mistakeIds } from '../lib/progress'
import { DEFAULT_SET_SIZE, scoreSession } from '../lib/session'
import { startSet } from '../lib/start'
import { practisedToday, streakLength } from '../lib/streak'
import { useAppState } from '../lib/store'
import { ChevronRight } from '../components/Icons'

/** "Sat 19 Dec" — short, because it sits on one line with the day count. */
const EXAM_SHORT = new Date(`${EXAM_DATE}T00:00:00Z`).toLocaleDateString('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export function Home() {
  const state = useAppState()
  const navigate = useNavigate()
  const days = daysUntilExam()
  const mistakes = mistakeIds(state)
  const session = state.session
  const unfinished = session && !session.finished ? session : null
  // An essay left part-written is unfinished work too, and losing it would
  // cost more than losing a place in a question set. It is only shown when
  // no set is open, so Home never offers two "carry on" banners at once.
  const essayRun = state.essay && !state.essay.finished ? state.essay : null
  const essayWords = wordCount(essayRun?.text ?? '')
  const total = ALL_QUESTIONS.length
  const setSize = Math.min(DEFAULT_SET_SIZE, total)
  const [asking, setAsking] = useState(false)
  const day = today()
  const streak = streakLength(state.daysPractised, day)
  const doneToday = practisedToday(state.daysPractised, day)
  const answered = Object.values(state.stats).filter((s) => s.seen > 0).length
  const seenPercent = total === 0 ? 0 : Math.round((answered / total) * 100)
  const week = weekFor(day)

  function startMixed() {
    startSet({ source: { kind: 'mixed' }, mode: 'learn', size: setSize })
    navigate('/session')
  }

  if (total === 0) {
    return (
      <div className="stack">
        <h1 className="title">KSHRD Practice</h1>
        <div className="card">
          <div className="empty">
            <div className="big">📄</div>
            <p>
              No questions yet. Add a JSON file in{' '}
              <code className="inline-code">src/content/questions/</code> and build again.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <div>
        <h1 className="title">KSHRD Practice</h1>
        {/* The day count and the streak share one line. They used to sit either
            side of the h1, which squeezed the title onto two lines. */}
        <div className="row-between headline-meta">
          <p className="sub" style={{ margin: 0 }}>
            {days > 1
              ? `${days} days left`
              : days === 1
                ? '1 day left'
                : days === 0
                  ? 'Exam today'
                  : 'Exam has passed'}{' '}
            · {EXAM_SHORT}
          </p>
          {state.daysPractised.length > 0 ? (
            <span
              className={doneToday ? 'streak' : 'streak cold'}
              title={doneToday ? 'Practised today' : 'Practise today to keep it'}
            >
              <span className="flame" aria-hidden="true">
                {doneToday ? '🔥' : '🌙'}
              </span>
              {streak}
              <span className="sr-only">
                {doneToday
                  ? ` day${streak === 1 ? '' : 's'} practised in a row, including today`
                  : ` day${streak === 1 ? '' : 's'} in a row. Practise today to keep the run going.`}
              </span>
            </span>
          ) : null}
        </div>
      </div>

      {/* ONE next action. The old page offered "carry on" AND "start new" as
          equals, so the first thing you saw was a choice instead of a verb. */}
      {asking ? (
        <div className="notice warn stack-s" role="group">
          <p style={{ margin: 0 }}>
            You have a set you did not finish. A new set will drop it.
          </p>
          <button className="btn btn-primary" type="button" onClick={startMixed}>
            Drop it and start {setSize} new
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => setAsking(false)}
          >
            Keep it
          </button>
        </div>
      ) : unfinished ? (
        <>
          <Link className="banner" to="/session">
            <span className="grow">
              <strong>Carry on where you stopped</strong>
              <small>
                Question {Math.min(unfinished.index + 1, unfinished.ids.length)} of{' '}
                {unfinished.ids.length}
              </small>
            </span>
            <ChevronRight />
          </Link>
          <button className="link-btn centred" type="button" onClick={() => setAsking(true)}>
            or start {setSize} new questions
          </button>
        </>
      ) : essayRun ? (
        <Link className="banner" to="/essay/write">
          <span className="grow">
            <strong>Carry on your essay</strong>
            <small>{essayWords === 0 ? 'Nothing written yet' : `${essayWords} words so far`}</small>
          </span>
          <ChevronRight />
        </Link>
      ) : (
        <button className="btn btn-primary" type="button" onClick={startMixed}>
          Practice {setSize} question{setSize === 1 ? '' : 's'}
        </button>
      )}

      {/* The two big numbers used to fill half the screen every visit. The day
          count moved up to the header, so only progress stays, as a strip. */}
      <div className="strip">
        <div
          className="tbar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answered}
          aria-label="Questions you have answered at least once"
        >
          <span style={{ width: `${seenPercent}%` }} />
        </div>
        <div className="tmeta">
          <span>
            {answered} of {total} seen
          </span>
          <span>{seenPercent}%</span>
        </div>
      </div>

      {/* Everything else, two across, so it fits on one screen instead of
          becoming six near-identical rows you have to scroll through. */}
      <div className="grid-2">
        <Link className="gtile" to="/practice">
          <span className="gname">Topics</span>
          <span className="gmeta">Pick one subject</span>
        </Link>

        <Link className="gtile" to="/mock">
          <span className="gname">Mock exam</span>
          <span className="gmeta">Every section, timed</span>
        </Link>

        {/* Mistakes takes the whole row when there is no score beside it, so
            the grid never shows a filler tile just to fill the gap. */}
        <Link
          className={`gtile${mistakes.length > 0 ? ' alert' : ''}${
            session?.finished ? '' : ' wide'
          }`}
          to="/mistakes"
        >
          {mistakes.length > 0 ? (
            <>
              <span className="gnum">{mistakes.length}</span>
              <span className="gmeta">to fix</span>
            </>
          ) : (
            <>
              <span className="gname">Mistakes</span>
              <span className="gmeta">Nothing to fix</span>
            </>
          )}
        </Link>

        {session?.finished ? <LastResultTile /> : null}
      </div>

      {week ? <ThisWeekRow /> : null}
    </div>
  )
}

/** The week's focus as one line of chips, not a card of prose. */
function ThisWeekRow() {
  const week = weekFor(today())
  if (!week) return null
  const ready = week.topics.filter((t) => topicCount(t) > 0)
  const notReady = week.topics.filter((t) => topicCount(t) === 0)

  return (
    <div className="stack-s">
      <p className="sub" style={{ margin: 0 }}>
        <b>{week.label}</b> · {week.focus}
      </p>
      {ready.length > 0 ? (
        <div className="chip-row">
          {ready.map((topic) => (
            <Link key={topic} className="chip" to={`/start/${topic}`}>
              {TOPIC_META[topic].label}
            </Link>
          ))}
        </div>
      ) : null}
      {notReady.length > 0 ? (
        <p className="sub" style={{ margin: 0 }}>
          Nothing written yet for {notReady.map((t) => TOPIC_META[t].label).join(', ')}.
        </p>
      ) : null}
    </div>
  )
}

function LastResultTile() {
  const state = useAppState()
  const session = state.session
  if (!session?.finished) return null
  const score = scoreSession(session, lookup(session.ids))
  return (
    <Link className="gtile" to="/review">
      <span className="gnum">{score.percent}%</span>
      <span className="gmeta">
        last set · {score.correct}/{score.total}
      </span>
    </Link>
  )
}
