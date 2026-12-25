import { Pencil } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getNote, UNREACHABLE } from '../../services/api'
import Button from '../button/Button'
import { useWayBack } from '../note-form/wayBack'
import ReviewDate from '../review-date/ReviewDate'
import StatusLabel from '../status-label/StatusLabel'
import TagLabel from '../tag-label/TagLabel'
import Window from '../window/Window'

/** Loads the whole note. `listed` is the note from the list, which is shown until then. */
export default function NoteWindow({ listed, course, onClose }) {
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(1)
  const wayBack = useWayBack()
  const note = loaded ?? listed

  useEffect(() => {
    let open = true
    getNote(listed.id).then(
      (whole) => open && setLoaded(whole),
      (problem) => open && setError(problem),
    )
    return () => {
      open = false
    }
  }, [listed.id, attempt])

  function tryAgain(event) {
    // The button disappears, so the keyboard continues in the text.
    event.currentTarget.closest('[data-start]').focus()
    setError(null)
    setAttempt(attempt + 1)
  }

  return (
    <Window large title={note.title} above={course?.name} onClose={onClose}>
      {/* The keyboard starts here, so the arrow keys scroll the text. */}
      <div
        data-start
        tabIndex={0}
        role="region"
        aria-label="Text of the note"
        className="min-h-32 overflow-y-auto px-6 py-4.5 whitespace-pre-wrap wrap-anywhere focus-visible:-outline-offset-3"
      >
        {loaded?.body}
        {loaded?.body === '' && <p className="text-muted">This note has no text.</p>}
        {!loaded && !error && <p className="text-muted">Loading…</p>}
        {error?.status === 404 && (
          <p role="alert">This note doesn&apos;t exist anymore. It may have been deleted.</p>
        )}
        {error && error.status !== 404 && (
          <div role="alert" className="grid justify-items-start gap-4">
            <p>{UNREACHABLE}</p>
            <Button onClick={tryAgain}>Try again</Button>
          </div>
        )}
      </div>
      <div className="flex min-h-14 flex-none flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-sand px-6 py-3">
        <StatusLabel status={note.status} />
        {note.review_due_date && <ReviewDate date={note.review_due_date} />}
        {note.tags.map(({ id, name }) => (
          <TagLabel key={id} name={name} whole />
        ))}
        {error?.status !== 404 && (
          <div className="ml-auto">
            <Button look="quiet" to={`/notes/${note.id}/edit`} state={wayBack}>
              <Pencil size={20} />
              Edit
            </Button>
          </div>
        )}
      </div>
    </Window>
  )
}
