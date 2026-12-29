import { Plus } from 'lucide-react'
import { useState } from 'react'
import AddCourseWindow from '../add-course-window/AddCourseWindow'
import Button from '../button/Button'
import Message from '../message/Message'

/** What a page shows to a student without courses. */
export default function EmptyShelf({
  text = 'Add your first course. Then you can write notes in it.',
}) {
  const [adding, setAdding] = useState(false)

  return (
    <Message title="Your shelf is empty" text={text}>
      <Button onClick={() => setAdding(true)}>
        <Plus size={20} />
        Add course
      </Button>
      {adding && <AddCourseWindow onClose={() => setAdding(false)} />}
    </Message>
  )
}
