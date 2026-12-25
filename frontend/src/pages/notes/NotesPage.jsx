import AddNote from '../../components/add-note/AddNote'
import EmptyShelf from '../../components/empty-shelf/EmptyShelf'
import NoteList from '../../components/note-list/NoteList'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { useShelf } from '../../stores/shelf'

export default function NotesPage() {
  const status = useShelf((shelf) => shelf.status)
  const empty = useShelf((shelf) => shelf.courses.length === 0)
  const hasNotes = useShelf((shelf) => shelf.courses.some(({ note_count: count }) => count > 0))

  return (
    <>
      <PageHeader title="All notes" action={hasNotes && <AddNote />} />
      {status !== 'ready' ? <ShelfStatus /> : empty ? <EmptyShelf /> : <NoteList />}
    </>
  )
}
