// A day such as "2026-12-26" has no time, so no time zone may move it to the day before.

/** The day as a Date for the calendar, which works in the time zone of the computer. */
export function toDate(day) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function toDay(date) {
  const pad = (number, length = 2) => String(number).padStart(length, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** For example "26 December 2026". `options` are those of `Intl.DateTimeFormat`. */
export function writeDay(day, options) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', ...options, timeZone: 'UTC' }).format(
    new Date(day),
  )
}
