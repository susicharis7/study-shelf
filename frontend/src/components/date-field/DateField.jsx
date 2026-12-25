import { Calendar as CalendarIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { writeDay } from '../../services/days'
import Calendar from '../calendar/Calendar'
import Labelled from '../field/Labelled'

/** A field that opens our calendar. `value` is a day such as "2026-12-26", or null. */
export default function DateField({ label, value, onChange }) {
  const [open, setOpen] = useState(false)
  const button = useRef(null)

  function close() {
    setOpen(false)
    button.current.focus()
  }

  function closeOnEscape(event) {
    if (open && event.key === 'Escape') close()
  }

  // Safari doesn't give a clicked button the keyboard, but the `tabIndex` around it.
  // Without it, a click on the calendar would look like a click next to it.
  return (
    <Labelled label={label}>
      {({ id, className }) => (
        <div
          tabIndex={-1}
          className="relative outline-none"
          onKeyDown={closeOnEscape}
          onBlur={({ currentTarget, relatedTarget }) =>
            !currentTarget.contains(relatedTarget) && setOpen(false)
          }
        >
          <button
            ref={button}
            type="button"
            id={id}
            aria-labelledby={`${id}-label ${id}`}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={`${className} flex min-h-11 cursor-pointer items-center justify-between text-left`}
          >
            <span className={value ? '' : 'text-muted'}>
              {value ? writeDay(value, { month: 'long', year: 'numeric' }) : 'Choose a date'}
            </span>
            <CalendarIcon size={20} />
          </button>
          {open && (
            <Calendar
              day={value}
              onChoose={(day) => {
                onChange(day)
                close()
              }}
            />
          )}
        </div>
      )}
    </Labelled>
  )
}
