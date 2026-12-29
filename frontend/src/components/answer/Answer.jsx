import { FileText } from 'lucide-react'
import { Link } from 'react-router'
import Button from '../button/Button'

// Brackets directly after a word, as in `nums[2]`, are code. The API leaves them alone too.
const NUMBERS = /([\p{L}\p{N}_](?:\[[^[\]\n]{1,40}\])+|\[\d+\])/u

const linkTo = ({ note_id: id }) => ({ to: `/notes/${id}`, state: { fromAsk: true } })

/** Turns each number such as `[1]` into a link to its note. Everything else stays plain text. */
function withLinks(text, sources) {
  return text.split(NUMBERS).map((part, index) => {
    const source = sources.find(({ number }) => part === `[${number}]`)
    if (!source) return part
    return (
      <Link
        key={index}
        {...linkTo(source)}
        title={source.title}
        aria-label={`${part} ${source.title}`}
        className="font-semibold text-blue hover:underline"
      >
        {part}
      </Link>
    )
  })
}

function Sources({ sources }) {
  return (
    <>
      <h2 className="mt-3.5 mb-0.5 text-sm font-semibold text-muted">Sources</h2>
      <ul>
        {sources.map((source) => (
          <li key={source.number} className="border-t border-sand first:border-transparent">
            <Link
              {...linkTo(source)}
              className="flex min-h-11 items-center gap-2 py-1.5 font-semibold text-blue underline"
            >
              <span className="min-w-3.5">{source.number}</span>
              <FileText size={18} className="flex-none" />
              <span className="min-w-0 wrap-anywhere">
                {source.title}{' '}
                <span className="text-sm font-normal text-muted">· {source.course_name}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/**
 * What the API answered. Without `answer`, the notes don't contain it. With `onAskAgain`, a button
 * includes notes that were not searched yet.
 */
export default function Answer({ answer, sources, notesLeft, onAskAgain }) {
  return (
    <>
      {answer ? (
        <p className="whitespace-pre-wrap wrap-anywhere">{withLinks(answer, sources)}</p>
      ) : notesLeft > 0 ? (
        <p className="font-semibold">I couldn&apos;t find this in the notes searched so far.</p>
      ) : (
        <>
          <p className="font-semibold">I couldn&apos;t find this in your notes.</p>
          <p className="text-muted">Try other words, or add a note about it.</p>
        </>
      )}
      {sources.length > 0 && <Sources sources={sources} />}
      {notesLeft > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-to-study px-3 py-2.5 text-to-study-text">
          <p>{notesLeft === 1 ? '1 note was' : `${notesLeft} notes were`} not searched yet.</p>
          {onAskAgain && (
            <Button look="quiet" onClick={onAskAgain}>
              Ask again
            </Button>
          )}
        </div>
      )}
    </>
  )
}
