// Runs the code in the study notes and checks that it really prints what the
// note says it prints.
//
// Run: npm run verify:notes
//
// The notes are read as truth. A worked example that prints something other
// than what is written beside it teaches the wrong thing, and no reader can
// catch it, because the whole reason they are reading is that they do not
// know yet. So the lines on screen ARE the program: this script runs the
// `source` exactly as the app shows it and compares stdout to `output`.
//
// There is no separate `program` field on purpose. A second copy of the code
// is a second thing to keep in step, and the copy on screen is the one that
// would quietly drift.

import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const NOTE_DIR = join(ROOT, 'src/content/notes')
const TIMEOUT_MS = 20_000
const POOL = 4

const failures = []
const counts = { node: 0, python: 0, java: 0, sqlite: 0 }

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { timeout: TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, ...opts },
      (error, stdout, stderr) => {
        resolve({
          ok: !error,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
          missing: Boolean(error && error.code === 'ENOENT'),
          timedOut: Boolean(error && error.killed),
        })
      },
    )
  })
}

function tidy(text) {
  return String(text)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .trim()
}

async function runBlock(block, dir) {
  if (block.run === 'node') {
    const file = join(dir, 'note.mjs')
    writeFileSync(file, `${block.source}\n`)
    return run(process.execPath, [file], { cwd: dir })
  }
  if (block.run === 'python') {
    const file = join(dir, 'note.py')
    writeFileSync(file, `${block.source}\n`)
    return run('python3', ['-I', file], { cwd: dir })
  }
  if (block.run === 'sqlite') {
    // The whole script is on screen, CREATE and INSERT included, so the
    // reader can see what the table held. No hidden seed to drift from.
    const file = join(dir, 'note.sql')
    writeFileSync(file, `${block.source}\n`)
    return run('sqlite3', ['-batch', '-noheader', ':memory:', `.read ${file}`], { cwd: dir })
  }
  if (block.run === 'java') {
    const file = join(dir, 'Main.java')
    writeFileSync(file, `${block.source}\n`)
    const built = await run('javac', ['-d', dir, file], { cwd: dir })
    if (!built.ok) return { ...built, stderr: `javac: ${built.stderr}` }
    return run('java', ['-cp', dir, 'Main'], { cwd: dir })
  }
  return { ok: false, stdout: '', stderr: `unknown runner "${block.run}"`, missing: false }
}

async function checkBlock(block) {
  counts[block.run] = (counts[block.run] ?? 0) + 1
  const dir = mkdtempSync(join(tmpdir(), 'kshrd-notes-'))
  try {
    const out = await runBlock(block, dir)
    if (out.missing) return `${block.run} is not installed, so this could not be checked`
    if (out.timedOut) return `${block.run} did not finish in ${TIMEOUT_MS / 1000}s`
    if (!out.ok) return `the code failed to run:\n${tidy(out.stderr).slice(0, 600)}`
    const got = tidy(out.stdout)
    const want = tidy(block.output)
    if (got !== want) {
      return `the note says it prints\n    ${want.replace(/\n/g, '\n    ')}\n  but it printed\n    ${got.replace(/\n/g, '\n    ')}`
    }
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function load() {
  let files = []
  try {
    files = readdirSync(NOTE_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort()
  } catch {
    return []
  }
  const out = []
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(NOTE_DIR, file), 'utf8'))
    for (const section of data.sections ?? []) {
      for (const [i, block] of (section.blocks ?? []).entries()) {
        if (block.kind === 'code' && block.output !== undefined) {
          out.push({ file, where: `${section.id}[block ${i}]`, block })
        }
      }
    }
  }
  return out
}

mkdirSync(NOTE_DIR, { recursive: true })
const items = load()
if (items.length === 0) {
  console.log('verify-notes: no note code with a claimed output yet.')
  process.exit(0)
}

let cursor = 0
async function worker() {
  while (cursor < items.length) {
    const { file, where, block } = items[cursor++]
    let problem
    try {
      problem = await checkBlock(block)
    } catch (err) {
      problem = `the check itself broke: ${err.message}`
    }
    if (problem) failures.push(`${file} ${where}: ${problem}`)
  }
}

await Promise.all(Array.from({ length: POOL }, worker))

const ran = Object.entries(counts)
  .filter(([, n]) => n > 0)
  .map(([k, n]) => `${k} ${n}`)
  .join(', ')
console.log(`verify-notes: ran ${items.length} code block(s) from the notes (${ran}).`)

if (failures.length > 0) {
  console.error(`\nverify-notes: ${failures.length} note(s) claim an output they do not print\n`)
  for (const f of failures) console.error(`  - ${f}\n`)
  process.exit(1)
}
