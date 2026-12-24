import { Plus } from 'lucide-react'
import { useState } from 'react'
import AddCourseWindow from '../../components/add-course-window/AddCourseWindow'
import Button from '../../components/button/Button'
import Message from '../../components/message/Message'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { useShelf } from '../../stores/shelf'

function EmptyShelf() {
  const [adding, setAdding] = useState(false)

  return (
    <Message
      title="Your shelf is empty"
      text="Add your first course. Then you can write notes in it."
    >
      <Button onClick={() => setAdding(true)}>
        <Plus size={20} />
        Add course
      </Button>
      {adding && <AddCourseWindow onClose={() => setAdding(false)} />}
    </Message>
  )
}

export default function NotesPage() {
  const status = useShelf((shelf) => shelf.status)
  const empty = useShelf((shelf) => shelf.courses.length === 0)

  return (
    <>
      <PageHeader title="All notes" />
      {status !== 'ready' ? (
        <ShelfStatus />
      ) : empty ? (
        <EmptyShelf />
      ) : (
        <Message title="Notes are coming soon" text="The notes of all courses will appear here." />
      )}
    </>
  )
}
