import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { useShelf } from '../../stores/shelf'
import AddCourseWindow from '../add-course-window/AddCourseWindow'
import IconButton from '../icon-button/IconButton'
import NoteCount from '../note-count/NoteCount'

// `before:` draws the light stripe on the spine.
const BOOK =
  'relative flex min-h-11 items-center gap-2.5 rounded-l rounded-r-xs py-1 pr-2.5 pl-6.5 text-[0.9375rem] leading-[1.2] font-semibold text-white hover:brightness-92 before:absolute before:inset-y-0 before:left-2.5 before:w-1.5 before:bg-white/55'
const OPEN_BOOK =
  'aria-[current=page]:z-10 aria-[current=page]:shadow-[0_0_0_4px_var(--color-ink)] aria-[current=page]:ring-2 aria-[current=page]:ring-white'

const HINTS = {
  loading: 'Loading…',
  failed: "Your courses couldn't be loaded.",
  ready: 'No courses yet',
}

/** The courses as a pile of books on a shelf. */
export default function CoursePile({ onNavigate }) {
  const courses = useShelf((shelf) => shelf.courses)
  const status = useShelf((shelf) => shelf.status)
  const [adding, setAdding] = useState(false)

  return (
    <section aria-labelledby="courses" className="pt-3">
      <div className="flex items-center justify-between pl-2.5">
        <h2 id="courses" className="text-sm font-semibold">
          Courses
        </h2>
        <IconButton label="Add course" onClick={() => setAdding(true)}>
          <Plus size={20} />
        </IconButton>
      </div>
      {adding && (
        <AddCourseWindow onClose={() => setAdding(false)} onAdded={onNavigate} />
      )}
      {courses.length === 0 && (
        <p className="px-2.5 pb-3 text-sm text-muted">{HINTS[status]}</p>
      )}
      <ul className="grid gap-0.75 rounded-b-[3px] border-b-8 border-wood pr-2.5">
        {courses.map(({ id, name, color, note_count }) => (
          <li key={id} className="nth-[3n]:w-[98%] nth-[3n+2]:w-[94%]">
            <NavLink
              to={`/courses/${id}`}
              onClick={onNavigate}
              className={`${BOOK} ${OPEN_BOOK} ${color}`}
            >
              <span title={name} className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
                {name}
              </span>
              <NoteCount count={note_count} />
            </NavLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
