import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import {
  ALL_ESSAYS,
  ESSAY_BY_ID,
  ESSAY_MINUTES,
  ESSAY_NOTE_PATH,
  defaultMinutes,
  SELF_CHECKS,
  feedbackText,
  measure,
  pickEssayId,
} from '../lib/essays'
import { makeRandom, newSeed } from '../lib/shuffle'
import { clearEssay, startEssay, toggleEssayCheck } from '../lib/start'
import { useAppState } from '../lib/store'

/**
 * The English Writing screen. One route, three states:
 *
 *   - nothing in the essay slot  -> pick a prompt and a clock, then start
 *   - an unfinished essay        -> carry on, or drop it
 *   - a finished essay           -> read it back, measure it, self-check it
 *
 * One route rather than three, because they are the same page at different
 * moments, and because a finished essay must not vanish the instant it is
 * handed in: reading it back IS the practice.
 *
 * Nothing here marks the essay. The app has no AI and no network at
 * runtime, by design, so it cannot. It counts, and it asks the writer the
 * questions a marker would ask.
 */
export function Essay() {
  const state = useAppState()
  const run = state.essay

  if (run && run.finished) return <Finished />
  if (run) return <Unfinished />
  return <Start />
}

// ----------------------------------------------------------------- start

function Start() {
  const state = useAppState()
  const navigate = useNavigate()
  // The prompt is drawn once per visit and kept in React state, not in the
  // saved state: a draw that re-ran on every render would flick through
  // prompts while you read the time buttons.
  const [essayId, setEssayId] = useState(() =>
    pickEssayId(state.essaysDone, makeRandom(newSeed())),
  )
  const essay = essayId ? ESSAY_BY_ID.get(essayId) : undefined
  const [minutes, setMinutes] = useState<number>(defaultMinutes(essay?.minutes ?? 30))
  const [showHint, setShowHint] = useState(false)
  const written = state.essaysDone.length

  if (!essay) {
    return (
      <div className="stack">
        <PageHeader title="English writing" backTo="/practice" />
        <div className="card">
          <div className="empty">
            <p>No essay prompts are loaded.</p>
            <Link className="btn btn-primary" to="/practice">
              Back to practice
            </Link>
          </div>
        </div>
      </div>
    )
  }

  function another() {
    setShowHint(false)
    const next = pickEssayId(state.essaysDone, makeRandom(newSeed()), essay?.id)
    if (next) {
      setEssayId(next)
      setMinutes(defaultMinutes(ESSAY_BY_ID.get(next)?.minutes ?? 30))
    }
  }

  function begin() {
    startEssay({ essayId: essay!.id, limitMs: minutes * 60_000 })
    navigate('/essay/write')
  }

  return (
    <>
      <div className="stack">
        <PageHeader title="English writing" backTo="/practice" />

        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            Your question
          </h2>
          <p className="essay-prompt">{essay.prompt}</p>
          <p className="sub" style={{ margin: 0 }}>
            Aim for about {essay.minWords} words.
          </p>
          {showHint ? (
            <p className="hint">Hint: {essay.hint}</p>
          ) : (
            <button type="button" className="link-btn" onClick={() => setShowHint(true)}>
              Show a hint
            </button>
          )}
        </div>

        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            How long
          </h2>
          <div className="chip-row">
            {ESSAY_MINUTES.map((n) => (
              <button
                key={n}
                type="button"
                className={`chip${n === minutes ? ' on' : ''}`}
                aria-pressed={n === minutes}
                onClick={() => setMinutes(n)}
              >
                {n} minutes
              </button>
            ))}
          </div>
          <p className="sub" style={{ margin: 0 }}>
            The clock runs from the saved start time, so it keeps counting if you close
            the app.
          </p>
        </div>

        {/* Same rule as the mock's start screen: say what is known and what
            is ours, because one exam decides a scholarship and a made-up
            number dressed as a fact would be worse than no number. */}
        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            What is real and what is ours
          </h2>
          <p className="sub" style={{ margin: 0 }}>
            <b>Real:</b> KSHRD call the section &ldquo;English Writing&rdquo;, and the one
            person we know who sat the paper says English was the only part that was not
            multiple choice.
          </p>
          <p className="sub" style={{ margin: 0 }}>
            <b>Ours:</b> the questions, the word counts and the minutes. KSHRD have
            published none of them. These are practice targets, nothing more.
          </p>
          <p className="sub" style={{ margin: 0 }}>
            <b>This app cannot mark writing.</b> There is no AI in it, so that it keeps
            working for ever. It gives you the question, the clock, the word count, and
            the questions a marker would ask you. The marking is yours, or someone
            else&rsquo;s.
          </p>
        </div>

        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            Before you start
          </h2>
          <p className="sub" style={{ margin: 0 }}>
            {written === 0
              ? `${ALL_ESSAYS.length} questions in the app. None written yet.`
              : `${written} of ${ALL_ESSAYS.length} questions written. New ones come first.`}
          </p>
          <Link className="read-about" to={ESSAY_NOTE_PATH}>
            Read how to plan an essay
          </Link>
        </div>
      </div>

      <div className="actionbar">
        <div className="btn-row">
          <button className="btn btn-secondary" type="button" onClick={another}>
            Another question
          </button>
          <button className="btn btn-primary" type="button" onClick={begin}>
            Start writing
          </button>
        </div>
      </div>
    </>
  )
}

// ------------------------------------------------------------ unfinished

/**
 * An essay was left part-written. Offered as "carry on" first, because the
 * clock is still running on it and a dropped draft cannot come back.
 */
function Unfinished() {
  const state = useAppState()
  const [asking, setAsking] = useState(false)
  const run = state.essay
  const essay = run ? ESSAY_BY_ID.get(run.essayId) : undefined
  const words = measure(run?.text ?? '').words

  return (
    <>
      <div className="stack">
        <PageHeader title="English writing" backTo="/practice" />
        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            You have one in progress
          </h2>
          <p className="essay-prompt">
            {essay ? essay.prompt : 'That question is not in the app any more.'}
          </p>
          <p className="sub" style={{ margin: 0 }}>
            {words === 0 ? 'Nothing written yet.' : `${words} word${words === 1 ? '' : 's'} so far.`}
          </p>
        </div>
      </div>

      <div className="actionbar">
        <div>
          {asking ? (
            <div className="stack-s">
              <p className="notice warn" style={{ margin: 0 }}>
                Dropping it deletes what you wrote. It cannot come back.
              </p>
              <div className="btn-row">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => setAsking(false)}
                >
                  Keep it
                </button>
                <button className="btn btn-primary" type="button" onClick={clearEssay}>
                  Drop it
                </button>
              </div>
            </div>
          ) : (
            <div className="btn-row">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setAsking(true)}
              >
                Drop it
              </button>
              <Link className="btn btn-primary" to="/essay/write">
                Carry on
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// -------------------------------------------------------------- finished

function Finished() {
  const state = useAppState()
  const run = state.essay
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  if (!run) return null
  const essay = ESSAY_BY_ID.get(run.essayId)
  const m = measure(run.text)
  const wrote = run.text.trim() !== ''
  // The results button belongs to THIS paper only. Without the id check it
  // stayed on screen for ever: after one mock, Practice -> "Write an essay"
  // always landed here, and the only way on was someone else's results.
  const session = state.session
  const thisPaper =
    session?.source.kind === 'mock' &&
    session.finished &&
    session.essayId === run.essayId

  /** Must run straight from the tap, or iOS refuses the clipboard. */
  async function copy() {
    if (!essay) return
    try {
      await navigator.clipboard.writeText(feedbackText(essay, run!.text))
      setCopied('yes')
    } catch {
      setCopied('no')
    }
  }

  return (
    <>
      <div className="stack">
        <PageHeader title="Your essay" backTo="/practice" />

        <div className="card stack-s">
          <h2 className="section" style={{ marginTop: 0 }}>
            The question
          </h2>
          <p className="essay-prompt">
            {essay ? essay.prompt : 'That question is not in the app any more.'}
          </p>
        </div>

        {wrote ? (
          <>
            {/* Counting, not marking. Every number here is a fact about the
                text. None of them is a score, and the page never adds them
                up into one, because that would be a mark by the back door. */}
            <div className="card stack-s">
              <h2 className="section" style={{ marginTop: 0 }}>
                What you wrote, measured
              </h2>
              <div className="secrow">
                <div className="top">
                  <span>Words</span>
                  <span>
                    {m.words}
                    {essay ? ` · aim was ${essay.minWords}` : ''}
                  </span>
                </div>
              </div>
              <div className="secrow">
                <div className="top">
                  <span>Paragraphs</span>
                  <span>{m.paragraphs}</span>
                </div>
              </div>
              <div className="secrow">
                <div className="top">
                  <span>Sentences</span>
                  <span>
                    {m.sentences} · about {m.averageSentence} words each
                  </span>
                </div>
              </div>
              <div className="secrow">
                <div className="top">
                  <span>Longest sentence</span>
                  <span>{m.longestSentence} words</span>
                </div>
              </div>
              <p className="sub" style={{ margin: 0 }}>
                These are counts, not a mark. The notes say a very long sentence is what
                loses marks, so the last line is the one to act on: go and look at that
                sentence.
                {m.paragraphs <= 1
                  ? ' It is also all one paragraph — leave a blank line between ideas.'
                  : ''}
              </p>
            </div>

            {/* The writer's own check. The four grammar questions are the
                four from the essay-structure note, in the same order. */}
            <div className="card stack-s">
              <h2 className="section" style={{ marginTop: 0 }}>
                Check it yourself
              </h2>
              <p className="sub" style={{ margin: 0 }}>
                Read your essay again and answer these. Ticking a box is a reminder, not
                a mark: nothing here gives you a score.
              </p>
              {SELF_CHECKS.map((check) => {
                const on = run.checks.includes(check.id)
                return (
                  <label key={check.id} className={`checkrow${on ? ' on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleEssayCheck(check.id)}
                    />
                    <span>
                      <b>{check.heading}</b>
                      <span>{check.ask}</span>
                    </span>
                  </label>
                )
              })}
              <Link className="read-about" to={ESSAY_NOTE_PATH}>
                Read the essay notes again
              </Link>
            </div>

            <div className="card stack-s">
              <h2 className="section" style={{ marginTop: 0 }}>
                Get it marked
              </h2>
              <p className="sub" style={{ margin: 0 }}>
                This copies the question, your essay and what to ask for. Paste it into
                any AI chat or send it to a teacher. Nothing about you is in it.
              </p>
              <button className="btn btn-secondary" type="button" onClick={copy}>
                Copy for feedback
              </button>
              {copied === 'yes' ? (
                <p className="notice good" style={{ margin: 0 }}>
                  Copied. Paste it into a chat.
                </p>
              ) : null}
              {copied === 'no' ? (
                <p className="notice bad" style={{ margin: 0 }}>
                  The phone would not let the app copy. Select the text below instead.
                </p>
              ) : null}
            </div>

            <div className="card stack-s">
              <h2 className="section" style={{ marginTop: 0 }}>
                What you wrote
              </h2>
              <p className="essay-read">{run.text}</p>
            </div>
          </>
        ) : (
          <div className="card">
            <div className="empty">
              <p>
                You handed in a blank page, so this question goes back in the pile for
                next time.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="actionbar">
        <div>
          {/* "Write another" is always here, or this screen is a dead end:
              it is the only thing that empties the slot. After a mock the
              results come first, because they are the next step. */}
          {thisPaper ? (
            <div className="btn-row">
              <button className="btn btn-secondary" type="button" onClick={clearEssay}>
                Write another
              </button>
              <Link className="btn btn-primary" to="/review">
                See the results
              </Link>
            </div>
          ) : (
            <button className="btn btn-primary" type="button" onClick={clearEssay}>
              Write another
            </button>
          )}
        </div>
      </div>
    </>
  )
}
