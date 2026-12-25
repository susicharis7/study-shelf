import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import Button from '../../components/button/Button'
import EmptyShelf from '../../components/empty-shelf/EmptyShelf'
import Message from '../../components/message/Message'
import NoteForm from '../../components/note-form/NoteForm'
import { useLeave } from '../../components/note-form/wayBack'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { getNote, UNREACHABLE } from '../../services/api'
import { dropDraft, useDrafts } from '../../stores/drafts'
import { useShelf } from '../../stores/shelf'

function NewNote() {
  const saveNote = useShelf((shelf) => shelf.saveNote)
  const leave = useLeave()
  const { state } = useLocation()
  const [, courseId] = state?.from?.match(/^\/courses\/(\d+)/) ?? []

  async function save(values) {
    if (!(await saveNote(null, values))) return false
    leave('Note saved')
    return true
  }

  return (
    <NoteForm
      start={{
        title: '',
        course_id: Number(courseId),
        body: '',
        status: 'to_study',
        review_due_date: null,
        tag_ids: [],
      }}
      onSave={save}
      onCancel={() => leave()}
    />
  )
}

function EditNote({ note }) {
  const { saveNote, deleteNote } = useShelf.getState()
  const leave = useLeave()
  const { title, course_id, body, status, review_due_date } = note
  const start = { title, course_id, body, status, review_due_date, tag_ids: note.tags.map(({ id }) => id) }

  async function save(_, changes) {
    const changed = Object.keys(changes).length > 0
    if (changed && !(await saveNote(note.id, changes))) return false
    leave(changed && 'Note saved')
    return true
  }

  async function remove() {
    if (await deleteNote(note.id)) leave('Note deleted')
  }

  return (
    <NoteForm
      id={note.id}
      start={start}
      onSave={save}
      onCancel={() => leave()}
      onDelete={remove}
    />
  )
}

/** The note of this form can still be on its way to the API, when the student left it meanwhile. */
function AfterSaving({ form, children }) {
  const saving = useDrafts((drafts) => drafts.saving[form])
  const [wait, setWait] = useState(saving)

  if (wait && !saving) setWait(false)
  return wait ? <p className="text-muted">Saving the note…</p> : children
}

/** Loads the note before it can be changed. */
function LoadNote({ id }) {
  const [note, setNote] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(1)

  useEffect(() => {
    let open = true
    getNote(id).then(
      (loaded) => open && setNote(loaded),
      ({ status }) => {
        if (!open) return
        if (status !== 404 && status !== 422) return setFailed(true)
        // Nobody can save its text any more.
        dropDraft(id)
        setNote('missing')
      },
    )
    return () => {
      open = false
    }
  }, [id, attempt])

  function tryAgain() {
    setFailed(false)
    setAttempt(attempt + 1)
  }

  if (note === 'missing') return <NoteNotFound />
  return (
    <>
      <PageHeader title="Edit note" />
      {note && <EditNote note={note} />}
      {!note && !failed && <p className="text-muted">Loading the note…</p>}
      {failed && (
        <div role="alert" className="grid justify-items-start gap-4">
          <p>{UNREACHABLE}</p>
          <Button onClick={tryAgain}>Try again</Button>
        </div>
      )}
    </>
  )
}

function NoteNotFound() {
  return (
    <>
      <PageHeader title="Note not found" />
      <Message title="This note doesn't exist" text="It may have been deleted.">
        <Link to="/" className="font-semibold text-red underline">
          All notes
        </Link>
      </Message>
    </>
  )
}

/** Writes a new note, or changes the one in the address. */
export default function NoteFormPage() {
  const { id } = useParams()
  const status = useShelf((shelf) => shelf.status)
  const empty = useShelf((shelf) => shelf.courses.length === 0)

  if (status === 'ready' && id) {
    return /^\d+$/.test(id) ? (
      <AfterSaving key={id} form={id}>
        <LoadNote id={id} />
      </AfterSaving>
    ) : (
      <NoteNotFound />
    )
  }
  return (
    <>
      <PageHeader title={id ? 'Edit note' : 'New note'} />
      {status !== 'ready' && <ShelfStatus />}
      {status === 'ready' && empty && <EmptyShelf />}
      {status === 'ready' && !empty && (
        <AfterSaving form="new">
          <NewNote />
        </AfterSaving>
      )}
    </>
  )
}
