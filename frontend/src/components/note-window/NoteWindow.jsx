import { UNREACHABLE } from '../../services/api'
import Button from '../button/Button'
import NoteDetails from '../whole-note/NoteDetails'
import { useWholeNote } from '../whole-note/useWholeNote'
import Window from '../window/Window'

/** Loads the whole note. `listed` is the note from the list, which is shown until then. */
export default function NoteWindow({ listed, course, onClose }) {
  const { note: loaded, problem, tryAgain } = useWholeNote(listed.id)
  const note = loaded ?? listed

  function retry(event) {
    // The button disappears, so the keyboard continues in the text.
    event.currentTarget.closest('[data-start]').focus()
    tryAgain()
  }

  return (
    <Window large title={note.title} above={course?.name} onClose={onClose}>
      {/* The keyboard starts here, so the arrow keys scroll the text. */}
      <div
        data-start
        tabIndex={0}
        role="region"
        aria-label="Text of the note"
        className="min-h-32 overflow-y-auto overscroll-contain px-6 py-4.5 whitespace-pre-wrap wrap-anywhere focus-visible:-outline-offset-3"
      >
        {loaded?.body}
        {loaded?.body === '' && <p className="text-muted">This note has no text.</p>}
        {!loaded && !problem && <p className="text-muted">Loading…</p>}
        {problem === 'missing' && (
          <p role="alert">This note doesn&apos;t exist anymore. It may have been deleted.</p>
        )}
        {problem === 'failed' && (
          <div role="alert" className="grid justify-items-start gap-4">
            <p>{UNREACHABLE}</p>
            <Button onClick={retry}>Try again</Button>
          </div>
        )}
      </div>
      <NoteDetails note={note} canEdit={problem !== 'missing'} />
    </Window>
  )
}
