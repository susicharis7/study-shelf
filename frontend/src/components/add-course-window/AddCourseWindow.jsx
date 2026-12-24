import { useNavigate } from 'react-router'
import { COURSE_NAME_LENGTH, useShelf } from '../../stores/shelf'
import NameWindow from '../name-window/NameWindow'

/** Asks for the name of a new course, then opens the course. `onAdded` runs only after that. */
export default function AddCourseWindow({ onClose, onAdded }) {
  const createCourse = useShelf((shelf) => shelf.createCourse)
  const navigate = useNavigate()

  async function save(name) {
    const course = await createCourse(name)
    if (!course) return
    onClose()
    navigate(`/courses/${course.id}`)
    onAdded?.()
  }

  return (
    <NameWindow item="course" maxLength={COURSE_NAME_LENGTH} onSave={save} onClose={onClose} />
  )
}
