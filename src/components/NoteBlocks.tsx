import type { NoteBlock } from '../types'
import { CodeBlock } from './CodeBlock'

/**
 * Renders the body of a note section.
 *
 * Blocks, not Markdown: this app ships no Markdown library, and a block list
 * is a shape `npm run validate` can check. A code block that declares an
 * output shows it, and `npm run verify` runs the very same lines, so what is
 * printed here was really printed by a machine.
 */
export function NoteBlocks({ blocks }: { blocks: NoteBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === 'p') {
          return (
            <p className="note-p" key={i}>
              {block.text}
            </p>
          )
        }
        if (block.kind === 'list') {
          return (
            <ul className="note-list" key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          )
        }
        return (
          <div className="note-code" key={i}>
            <CodeBlock code={{ lang: block.lang, source: block.source }} />
            {block.output === undefined ? null : (
              <div className="note-out">
                <span className="note-out-tag">PRINTS</span>
                <pre>{block.output}</pre>
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
