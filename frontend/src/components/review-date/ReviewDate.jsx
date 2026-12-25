import { CalendarClock } from 'lucide-react'
import { writeDay } from '../../services/days'

/** `date` is a day such as "2026-12-26", without a time. */
export default function ReviewDate({ date }) {
  const thisYear = date.startsWith(`${new Date().getFullYear()}-`)
  const text = writeDay(date, { month: 'short', year: thisYear ? undefined : 'numeric' })

  return (
    <span className="inline-flex flex-none items-center gap-1.5 text-sm">
      <CalendarClock size={15} />
      <span className="sr-only">Review by </span>
      <time dateTime={date}>{text}</time>
    </span>
  )
}
