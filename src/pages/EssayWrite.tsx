import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { ClockIcon } from '../components/Icons'
import { ESSAY_BY_ID, essayLeftMs, wordCount } from '../lib/essays'
import { formatClock } from '../lib/session'
import { finishEssay, saveEssayDraft } from '../lib/start'
import type { EssayRun } from '../lib/storage'
import { useAppState } from '../lib/store'

/** How long to wait after the last keystroke before saving the draft. */
const SAVE_AFTER_MS = 700

export function EssayWrite() {
  const run = useAppState().essay

  // The guard sits in its own component so the writer below can use hooks
  // without their order ever depending on whether an essay exists.
  if (!run || run.finished) {
    return (
      <div className="stack">
        <PageHeader title="English writing" backTo="/practice" />
        <div className="card">
          <div className="empty">
            <p>There is no essay in progress.</p>
            <Link className="btn btn-primary" to="/essay">
              Start one
            </Link>
          </div>
        </div>
      </div>
    )
  }
  return <Writer run={run} />
}

function Writer({ run }: { run: EssayRun }) {
  const navigate = useNavigate()
  const essay = ESSAY_BY_ID.get(run.essayId)
  // The draft lives in React while it is being typed and goes to storage on
  // a delay. Sending every keystroke through the store would rewrite the
  // whole save and re-render the app on each letter.
  const [text, setText] = useState(run.text)
  const [now, setNow] = useState(() => Date.now())
  const [confirming, setConfirming] = useState(false)
  // The listeners below fire long after their effect was set up, so they
  // read the newest text from here rather than closing over an old copy.
  const latest = useRef(text)
  useEffect(() => {
    latest.current = text
  }, [text])

  const left = essayLeftMs(run, now)
  const words = wordCount(text)

  // The clock is worked out from the saved start time every second, never
  // counted up, because iOS stops JavaScript while the app is in the
  // background. An essay left in a pocket comes back with the right time.
  useEffect(() => {
    if (run.limitMs === null) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [run.limitMs])

  // Save shortly after typing stops.
  useEffect(() => {
    const id = window.setTimeout(() => saveEssayDraft(text), SAVE_AFTER_MS)
    return () => window.clearTimeout(id)
  }, [text])

  // Save at once when the app is about to be put away or closed. iOS kills
  // a background tab without warning, and the delay above would still be
  // waiting. The cleanup covers walking to another page inside the app.
  useEffect(() => {
    function flush() {
      saveEssayDraft(latest.current)
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', flush)
      flush()
    }
  }, [])

  // Time up: hand it in as it stands, the same way a timed set closes.
  useEffect(() => {
    if (left === null || left > 0) return
    finishEssay(latest.current)
    navigate('/essay')
  }, [left, navigate])

  function handIn() {
    finishEssay(text)
    navigate('/essay')
  }

  return (
    <>
      <div className="stack">
        <PageHeader
          title={run.fromMock ? 'English writing' : 'Your essay'}
          backTo="/essay"
          right={
            left !== null ? (
              <span className={`clock${left < 120_000 ? ' low' : ''}`}>
                <ClockIcon />
                {formatClock(left)}
              </span>
            ) : null
          }
        />

        {/* The question and the count stay at the TOP. On a phone the
            keyboard covers the bottom of the screen while you type, so
            anything you need to glance at belongs up here. */}
        <div className="card stack-s">
          <p className="essay-prompt">
            {essay ? essay.prompt : 'That question is not in the app any more.'}
          </p>
          <div className="tmeta">
            <span>
              {words} word{words === 1 ? '' : 's'}
              {essay ? ` of about ${essay.minWords}` : ''}
            </span>
            <span>{essay && words >= essay.minWords ? 'long enough' : ''}</span>
          </div>
          {essay ? (
            <div
              className={`tbar${words >= essay.minWords ? ' done' : ''}`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={essay.minWords}
              aria-valuenow={Math.min(words, essay.minWords)}
              aria-label={`${words} of about ${essay.minWords} words`}
            >
              <span
                style={{ width: `${Math.min(100, (words / essay.minWords) * 100)}%` }}
              />
            </div>
          ) : null}
        </div>

        {run.fromMock && run.limitMs === null ? (
          <p className="notice warn">
            The paper&rsquo;s clock had already run out, so this part has no clock. In the
            real exam you would have no time left for it. Write it anyway for the
            practice, and next time leave yourself time.
          </p>
        ) : null}

        <textarea
          className="essay-box"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Start with one sentence that answers the question."
          aria-label="Your essay"
          /* Off on purpose. He is practising English, and iOS would quietly
             correct the very mistakes this exercise exists to find. */
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="sentences"
        />

        <p className="sub">
          Saved as you type. Leave a blank line between paragraphs. You will see the word
          count, the self-check list and a Copy button when you hand it in.
        </p>
      </div>

      <div className="actionbar">
        <div>
          {confirming ? (
            <div className="stack-s">
              <p className="notice warn" style={{ margin: 0 }}>
                {words === 0
                  ? 'Nothing written. Hand in a blank page?'
                  : `Hand in ${words} word${words === 1 ? '' : 's'}? You cannot carry on after this.`}
              </p>
              <div className="btn-row">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => setConfirming(false)}
                >
                  Keep writing
                </button>
                <button className="btn btn-primary" type="button" onClick={handIn}>
                  Hand it in
                </button>
              </div>
            </div>
          ) : (
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => setConfirming(true)}
            >
              Hand it in
            </button>
          )}
        </div>
      </div>
    </>
  )
}
