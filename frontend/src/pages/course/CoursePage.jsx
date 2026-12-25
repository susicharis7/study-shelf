import { Pencil, Trash } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import AddNote from '../../components/add-note/AddNote'
import DeleteWindow from '../../components/delete-window/DeleteWindow'
import IconButton from '../../components/icon-button/IconButton'
import Message from '../../components/message/Message'
import NameWindow from '../../components/name-window/NameWindow'
import NoteList from '../../components/note-list/NoteList'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { COURSE_NAME_LENGTH, useShelf } from '../../stores/shelf'

function DeleteCourse({ course, onDelete, onClose }) {
  const { name, note_count: count } = course
  const notes = `${count} ${count === 1 ? 'note' : 'notes'}`

  return (
    <DeleteWindow
      name={name}
      button={count ? `Delete course and ${notes}` : 'Delete course'}
      onDelete={onDelete}
      onClose={onClose}
    >
      {count === 0 && 'It has no notes.'}
      {count > 0 && <strong>{count === 1 ? 'Its note is' : `Its ${notes} are`} deleted too.</strong>}{' '}
      This can&apos;t be undone.
    </DeleteWindow>
  )
}

function Course({ id }) {
  const status = useShelf((shelf) => shelf.status)
  const course = useShelf((shelf) => shelf.courses.find((one) => String(one.id) === id))
  const renameCourse = useShelf((shelf) => shelf.renameCourse)
  const deleteCourse = useShelf((shelf) => shelf.deleteCourse)
  const [open, setOpen] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const close = () => setOpen(null)

  if (status !== 'ready') {
    return (
      <>
        <PageHeader title="Course" />
        <ShelfStatus />
      </>
    )
  }
  if (!course) {
    // `replace` keeps the deleted course out of the Back button.
    if (deleting) return <Navigate to="/" replace />
    return (
      <>
        <PageHeader title="Course not found" />
        <Message title="This course doesn't exist" text="It may have been deleted.">
          <Link to="/" className="font-semibold text-red underline">
            All notes
          </Link>
        </Message>
      </>
    )
  }

  async function rename(name) {
    await renameCourse(course.id, name)
    close()
  }

  async function remove() {
    setDeleting(true)
    await deleteCourse(course.id).catch((error) => {
      setDeleting(false)
      throw error
    })
  }

  return (
    <>
      <PageHeader title={course.name} action={course.note_count > 0 && <AddNote />}>
        <IconButton label="Rename course" onClick={() => setOpen('rename')}>
          <Pencil size={20} />
        </IconButton>
        <IconButton label="Delete course" className="text-red" onClick={() => setOpen('delete')}>
          <Trash size={20} />
        </IconButton>
      </PageHeader>
      <NoteList courseId={course.id} />
      {open === 'rename' && (
        <NameWindow
          item="course"
          name={course.name}
          maxLength={COURSE_NAME_LENGTH}
          onSave={rename}
          onClose={close}
        />
      )}
      {open === 'delete' && <DeleteCourse course={course} onDelete={remove} onClose={close} />}
    </>
  )
}

export default function CoursePage() {
  const { id } = useParams()
  // `key` starts every course afresh, without a window or name from the one before.
  return <Course key={id} id={id} />
}
