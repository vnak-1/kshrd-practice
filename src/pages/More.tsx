import { useRef, useState } from 'react'
import { ALL_QUESTIONS, lookup } from '../lib/content'
import { backupFilename, fromBackupText, saveBackupFile, toBackupText } from '../lib/backup'
import { EXAM_DATE, daysUntilExam, today } from '../lib/countdown'
import { requestPersistentStorage } from '../lib/storage'
import { hasSaveProblem, replaceState, resetAll, update, useAppState } from '../lib/store'
import { TOPIC_META } from '../lib/topics'

type Note = { kind: 'ok' | 'bad'; text: string } | null

const EXAM_LABEL = new Date(`${EXAM_DATE}T00:00:00Z`).toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

/**
 * true when the app was opened from a home-screen icon rather than from the
 * browser. iOS does not support the standard display-mode query on older
 * versions, so Safari's own `navigator.standalone` is checked as well.
 */
function isInstalled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true
  } catch {
    // matchMedia can throw in odd embedded browsers. Treat it as "not installed".
  }
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function More() {
  const state = useAppState()
  const [note, setNote] = useState<Note>(null)
  const [paste, setPaste] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const answered = Object.values(state.stats).filter((s) => s.seen > 0).length
  const flagged = lookup(state.flagged)
  const days = state.daysPractised.length

  async function backup() {
    const result = await saveBackupFile(toBackupText(state), backupFilename(today()))
    if (result === 'failed') {
      setNote({ kind: 'bad', text: 'The backup did not save. Try again.' })
    } else {
      setNote({
        kind: 'ok',
        text: result === 'shared' ? 'Saved. Pick "Save to Files".' : 'Backup file downloaded.',
      })
      update((s) => ({ ...s, lastBackupAt: Date.now() }))
    }
  }

  function restore(text: string) {
    const parsed = fromBackupText(text)
    if (!parsed) {
      setNote({ kind: 'bad', text: 'That file is not a backup from this app.' })
      return
    }
    replaceState(parsed)
    setPaste('')
    setNote({ kind: 'ok', text: 'Progress restored.' })
  }

  async function pickFile(file: File | undefined) {
    if (!file) return
    try {
      restore(await file.text())
    } catch {
      setNote({ kind: 'bad', text: 'The file could not be read.' })
    }
  }

  async function keepOffline() {
    const ok = await requestPersistentStorage()
    setNote(
      ok
        ? { kind: 'ok', text: 'This phone will keep your progress.' }
        : { kind: 'bad', text: 'The browser said no. Keep a backup file instead.' },
    )
  }

  return (
    <div className="stack">
      <h1 className="title">More</h1>

      {hasSaveProblem() ? (
        <p className="notice warn">
          This browser is not saving progress. Private browsing does that. Open the app in a
          normal tab.
        </p>
      ) : null}

      {note ? (
        <p className={`notice${note.kind === 'bad' ? ' bad' : ' good'}`} role="status">
          {note.text}
        </p>
      ) : null}

      {/* Three numbers, one line each, no card around them. They are the only
          thing on this page you read rather than press. */}
      <div className="strip">
        <div className="tmeta">
          <span>Questions answered</span>
          <span>
            {answered} of {ALL_QUESTIONS.length}
          </span>
        </div>
        <div className="tmeta">
          <span>Days practised</span>
          <span>{days}</span>
        </div>
        <div className="tmeta">
          <span>Exam</span>
          <span>
            {EXAM_LABEL} · {daysUntilExam()} days
          </span>
        </div>
      </div>

      {/* The one button on this page worth pressing often. Everything else to
          do with backups is one tap further in. */}
      <button className="btn btn-secondary" type="button" onClick={() => void backup()}>
        Save a backup file
      </button>
      <p className="sub" style={{ margin: 0 }}>
        Progress lives on this phone only. A backup file is the way to move it or get it
        back.
      </p>

      <details className="more-group">
        <summary>Restore or protect progress</summary>
        <div className="body">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => fileInput.current?.click()}
          >
            Restore from a backup file
          </button>
          <input
            ref={fileInput}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void pickFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => void keepOffline()}
          >
            Ask the phone to keep my data
          </button>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            rows={4}
            placeholder="Or paste backup text here"
            aria-label="Backup text"
          />
          <button
            className="btn btn-secondary"
            type="button"
            disabled={paste.trim() === ''}
            onClick={() => restore(paste)}
          >
            Restore from pasted text
          </button>
        </div>
      </details>

      {flagged.length > 0 ? (
        <details className="more-group">
          <summary>Flagged questions ({flagged.length})</summary>
          <div className="body">
            {/* The row used to show the topic and the prompt. Most Java
                questions share the prompt "What does this Java code print?",
                so every row read the same and none could be told apart. The
                subtopic is what actually differs. */}
            {flagged.map((q) => (
              <div key={q.id} className="tile flat">
                <span className="grow">
                  <span className="name">{q.subtopic}</span>
                  <span className="meta">{TOPIC_META[q.topic].label}</span>
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() =>
                    update((s) => ({ ...s, flagged: s.flagged.filter((id) => id !== q.id) }))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {isInstalled() ? null : (
        <details className="more-group">
          <summary>Put it on your home screen</summary>
          <div className="body">
            <p className="sub" style={{ margin: 0 }}>
              Then it opens like a normal app, with no address bar, and it works with no
              internet.
            </p>
            <ol className="sub steps">
              <li>
                Open this page in <b>Safari</b> on iPhone, or <b>Chrome</b> on Android.
              </li>
              <li>
                Tap the <b>Share</b> button on iPhone, or the <b>three dots</b> menu on
                Android.
              </li>
              <li>
                Choose <b>Add to Home Screen</b>.
              </li>
              <li>Open the app from the new icon.</li>
            </ol>
          </div>
        </details>
      )}

      <details className="more-group">
        <summary>About this app</summary>
        <div className="body">
          <p className="sub" style={{ margin: 0 }}>
            A practice app for the KSHRD 15th Generation written test. It works with no
            internet, no account and no sign-in. Every question and answer ships inside the
            app.
          </p>
        </div>
      </details>

      {/* Closed, and last. It was a card the same size and colour as "Save a
          backup", one scroll above it. */}
      <details className="more-group">
        <summary>Delete my progress</summary>
        <div className="body">
          <p className="sub" style={{ margin: 0 }}>
            This deletes every answer, mistake and flag on this phone.
          </p>
          {confirmReset ? (
            <>
              <p className="notice bad">This cannot be undone.</p>
              <button
                className="btn btn-danger"
                type="button"
                onClick={() => {
                  resetAll()
                  setConfirmReset(false)
                  setNote({ kind: 'ok', text: 'Progress deleted.' })
                }}
              >
                Yes, delete my progress
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setConfirmReset(false)}
              >
                Keep my progress
              </button>
            </>
          ) : (
            <button
              className="btn btn-danger"
              type="button"
              onClick={() => setConfirmReset(true)}
            >
              Delete my progress
            </button>
          )}
        </div>
      </details>
    </div>
  )
}
