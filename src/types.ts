// Shapes of the data. The question files in src/content/questions/*.json must
// match `Question`. `npm run validate` checks every file against these rules.

export const SECTIONS = ['aptitude', 'technical', 'english'] as const
export type Section = (typeof SECTIONS)[number]

export const TOPICS = [
  'logic',
  'numerical',
  'analytical',
  // Added 17 Dec 2026, two days before the exam, from an "IT Exam
  // Preparation" admissions deck the user supplied. Its own text names no
  // organisation, so treat the source as the user's, not as confirmed
  // KSHRD material. The deck names three subjects and this is the second.
  // It is NOT the puzzles in 'analytical': it asks what you would DO.
  'scenario',
  'java',
  'html',
  'css',
  'javascript',
  'react',
  'nextjs',
  'sql',
  'networking',
  'ai',
  'grammar',
] as const
export type Topic = (typeof TOPICS)[number]

/** concept = knowledge, syntax = "is this line valid", output = "what prints". */
export const KINDS = ['concept', 'syntax', 'output'] as const
export type Kind = (typeof KINDS)[number]

export const RUNNERS = ['java', 'node', 'sqlite', 'python', 'review'] as const
export type Runner = (typeof RUNNERS)[number]

export interface QuestionOption {
  text: string
  correct: boolean
  /** Why this option is right, or why it is wrong. Shown after answering. */
  why: string
  /** Exact program output, when it differs from the short `text` shown. */
  match?: string
}

export interface QuestionCode {
  lang: string
  source: string
}

export interface QuestionVerify {
  runner: Runner
  /** Full runnable program for the `java` / `node` / `python` runners. */
  program?: string
  /** Python expression, when no `program`. Must print the correct text. */
  check?: string
  /**
   * 'stdout' (default), 'exception:<ClassName>', or
   * 'compile_error:<part of the javac message>'. The javac message is
   * required, so the code must fail for the reason the question claims.
   */
  expect?: string
  /** Only for runner 'review': set by a second reviewer, never by the writer. */
  reviewed?: boolean
  /**
   * Fill-the-blank. Put `{{BLANK}}` in `program` and `____` in the code on
   * screen. Verify drops every option into the blank and runs it: the right
   * one must print `output`, and no wrong one may.
   */
  output?: string
  /** SQL setup for the `sqlite` runner, on top of the shared seed. */
  setup?: string
  /** The query to run for the `sqlite` runner. */
  query?: string
}

export interface Question {
  id: string
  section: Section
  topic: Topic
  subtopic: string
  difficulty: 1 | 2 | 3
  kind: Kind
  prompt: string
  code?: QuestionCode
  options: QuestionOption[]
  hint?: string
  /** true = never shuffle the options (e.g. "A and B" style answers). */
  fixedOrder?: boolean
  /** true = the options are code, so show them in the code font. */
  codeOptions?: boolean
  verify: QuestionVerify
}

// ---------------------------------------------------------------- notes
//
// Study material. One file per topic in src/content/notes/, so a topic can
// be READ before it is practised. Written as blocks, not Markdown: there is
// no Markdown library in this app, and blocks are a shape `npm run validate`
// can check. All original writing — see the rule in PLAN.md.

export interface NoteParagraph {
  kind: 'p'
  text: string
}

export interface NoteList {
  kind: 'list'
  items: string[]
}

export interface NoteCode {
  kind: 'code'
  lang: string
  source: string
  /**
   * What `source` prints. Only set this when `source` is a WHOLE program that
   * can be run as it stands, because `npm run verify` runs exactly the lines
   * on screen and compares. Notes must not claim an output nobody checked.
   */
  output?: string
  /** Which runner proves `output`. Required whenever `output` is set. */
  run?: Runner
}

export type NoteBlock = NoteParagraph | NoteList | NoteCode

export interface NoteSection {
  /** Slug, unique inside the topic. Used in the URL: /learn/:topic/:id */
  id: string
  title: string
  /** The one line to remember. Shown in a box above the body. */
  key: string
  /**
   * Question subtopics this section explains, spelled exactly as in the
   * question files. This is what lets an answer screen link to the right
   * section. validate fails on a subtopic that no question uses.
   */
  covers: string[]
  blocks: NoteBlock[]
}

export interface TopicNotes {
  topic: Topic
  sections: NoteSection[]
}

// ---------------------------------------------------------------- essays
//
// The English Writing section. KSHRD call the subject "English Writing" and
// the one person we have who sat the paper says English was the only part
// that was not multiple choice, so this is almost certainly an essay.
//
// The app CANNOT mark writing. There is no AI and no network at runtime, by
// design: this app has to keep working after the subscription ends. So an
// essay run gives a prompt, a clock, a word count, mechanical measures of
// what was written, and a self-check list. It never gives a score, and the
// essay never enters the mock's percentage.

export const ESSAY_KINDS = [
  'motivation',
  'experience',
  'personal',
  'opinion',
  'technical-opinion',
] as const
export type EssayKind = (typeof ESSAY_KINDS)[number]

export interface Essay {
  id: string
  kind: EssayKind
  prompt: string
  /**
   * A practice target, NOT a rule from KSHRD. Nobody has published a word
   * count for the real paper. Nothing in the app blocks a shorter essay.
   */
  minWords: number
  /**
   * A practice length, NOT a rule from KSHRD. The writer picks the clock on
   * the start screen; this is only the suggestion it starts on.
   */
  minutes: number
  /** One line of advice, shown behind a tap so it never spoils the task. */
  hint: string
}
