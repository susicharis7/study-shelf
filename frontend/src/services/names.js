import { UNREACHABLE } from './api'

/** The API cleans a name or title the same way. */
export const cleanName = (name) => name.trim().split(/\s+/).join(' ')

/** The message for a text that is too long. Counts an emoji as one character, like the API. */
export function tooLong(text, max, what = 'name') {
  const length = [...text].length
  if (length <= max) return undefined
  const written = (number) => number.toLocaleString('en')
  return `Use at most ${written(max)} characters. This ${what} has ${written(length)}.`
}

/** Why the API refused the name of a course or tag. `item` is "course" or "tag". */
export function explainName(error, item) {
  if (error.status === 409) return `You already have a ${item} with this name`
  if (error.status === 422) return "This name has characters that can't be used"
  if (error.status === 404) return `This ${item} doesn't exist anymore`
  return UNREACHABLE
}
