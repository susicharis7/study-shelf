import { useEffect, useRef, useState } from 'react'
import { UNREACHABLE } from '../../services/api'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'
import Message from '../message/Message'
import NoteCard from '../note-card/NoteCard'
import NoteWindow from '../note-window/NoteWindow'
import { useNotes } from './useNotes'

const count = (number) => `${number} ${number === 1 ? 'note' : 'notes'}`

/** The notes of one course, or of all courses without `courseId`. */
export default function NoteList({ courseId }) {
  const courses = useShelf((shelf) => shelf.courses)
  const { status, items, total, more, firstAdded, tryAgain, loadMore } = useNotes(courseId)
  const [open, setOpen] = useState(null)
  const cards = useRef(null)
  const courseOf = (note) => courses.find(({ id }) => id === note.course_id)

  // **Load more** can disappear, so the keyboard continues at the first new note.
  useEffect(() => {
    if (firstAdded) cards.current.children[firstAdded].focus({ preventScroll: true })
  }, [firstAdded])

  if (status === 'loading') return <p className="text-muted">Loading notes…</p>
  if (status === 'failed') {
    return (
      <div role="alert" className="grid justify-items-start gap-4">
        <p>{UNREACHABLE}</p>
        <Button onClick={tryAgain}>Try again</Button>
      </div>
    )
  }
  if (items.length === 0) {
    return <Message title="No notes yet" text="The notes you write will appear here." />
  }

  return (
    <>
      <p className="mb-3 text-muted">{count(total)}</p>
      <ul
        ref={cards}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-x-4.5 gap-y-6"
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
      {items.length < total && (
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
