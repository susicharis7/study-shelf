import { useEffect, useRef, useState } from 'react'
import { UNREACHABLE } from '../../services/api'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'
import Message from '../message/Message'
import NoteCard from '../note-card/NoteCard'
import NoteFilters from '../note-filters/NoteFilters'
import { useNoteFilters } from '../note-filters/useNoteFilters'
import NoteWindow from '../note-window/NoteWindow'
import { useNotes } from './useNotes'

const count = (number) => `${number} ${number === 1 ? 'note' : 'notes'}`

/** The notes of one course, or of all courses without `courseId`, with the filters above them. */
export default function NoteList({ courseId }) {
  const courses = useShelf((shelf) => shelf.courses)
  const filters = useNoteFilters()
  const { filtered } = filters
  const { status, items, total, more, firstAdded, tryAgain, loadMore } = useNotes({
    courseId,
    status: filters.status,
    tagIds: filters.tagIds,
  })
  const [open, setOpen] = useState(null)
  const cards = useRef(null)
  const firstFilter = useRef(null)
  const courseOf = (note) => courses.find(({ id }) => id === note.course_id)
  const loading = status === 'loading'

  // **Load more** can disappear, so the keyboard continues at the first new note.
  useEffect(() => {
    if (firstAdded) cards.current.children[firstAdded].focus({ preventScroll: true })
  }, [firstAdded])

  // Until the notes are there, the sidebar already knows whether there are any.
  const hasNotes =
    status === 'ready'
      ? total > 0
      : courses.some(({ id, note_count }) => note_count > 0 && (!courseId || id === courseId))
  if (!hasNotes && !filtered && status === 'ready') {
    return <Message title="No notes yet" text="The notes you write will appear here." />
  }

  function clearFilters() {
    filters.clear()
    firstFilter.current.focus()
  }

  return (
    <>
      {(hasNotes || filtered) && <NoteFilters ref={firstFilter} filters={filters} />}
      {status === 'failed' ? (
        <div role="alert" className="grid justify-items-start gap-4">
          <p>{UNREACHABLE}</p>
          <Button onClick={tryAgain}>Try again</Button>
        </div>
      ) : (
        <div className="mb-1.5 flex min-h-11 items-center gap-2.5 text-muted">
          <p role="status">{loading ? 'Loading notes…' : count(total)}</p>
          {filtered && (loading || total > 0) && (
            <Button look="text" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}
      {status === 'ready' && total === 0 && (
        <Message title="No notes match" text="Try fewer filters, or other ones.">
          <Button onClick={clearFilters}>Clear filters</Button>
        </Message>
      )}
      <ul
        ref={cards}
        aria-busy={loading}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-x-4.5 gap-y-6 transition-opacity aria-busy:opacity-60 aria-busy:delay-150"
      >
        {items.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            course={courseOf(note)}
            onExpand={() => setOpen(note)}
          />
        ))}
      </ul>
      {!loading && items.length < total && (
        <div className="mt-7 grid justify-items-center gap-1.5 text-center text-muted">
          {more === 'failed' && (
            <p role="alert" className="font-semibold text-red">
              {UNREACHABLE}
            </p>
          )}
          <Button look="quiet" aria-disabled={more === 'loading'} onClick={loadMore}>
            {more === 'loading' ? 'Loading…' : 'Load more'}
          </Button>
          <p>
            {items.length} of {count(total)}
          </p>
        </div>
      )}
      {open && <NoteWindow listed={open} course={courseOf(open)} onClose={() => setOpen(null)} />}
    </>
  )
}
