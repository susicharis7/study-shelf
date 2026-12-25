import { CalendarClock } from 'lucide-react'

/** `date` is a day such as "2026-12-26", without a time. */
export default function ReviewDate({ date }) {
  // Read and shown in UTC, so no time zone can move it to the day before.
  const text = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: date.startsWith(`${new Date().getFullYear()}-`) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date))

  return (
    <span className="inline-flex flex-none items-center gap-1.5 text-sm">
      <CalendarClock size={15} />
      <span className="sr-only">Review by </span>
      <time dateTime={date}>{text}</time>
    </span>
  )
}
