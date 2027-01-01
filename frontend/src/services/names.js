/** The API cleans a name or title the same way. */
export const cleanName = (name) => name.trim().split(/\s+/).join(' ')

/** The message for a text that is too long. Counts an emoji as one character, like the API. */
export function tooLong(text, max, what = 'name') {
  const length = [...text].length
  if (length <= max) return undefined
  const written = (number) => number.toLocaleString('en')
  return `Use at most ${written(max)} characters. This ${what} has ${written(length)}.`
}

const QUOTED_LENGTH = 40

/** A name in a sentence. The end of a long one is left out, so the sentence stays short. */
export function quote(name) {
  const letters = [...name]
  const short = letters.slice(0, QUOTED_LENGTH).join('').trimEnd()
  return `“${letters.length > QUOTED_LENGTH ? `${short}…` : name}”`
}

/** Why the API refused the name of an `item`: a "course", "tag" or "key". Null if it didn't. */
export function explainName(error, item) {
  if (error.status === 409) return `You already have a ${item} with this name`
  if (error.status === 422) return "This name has characters that can't be used"
  if (error.status === 404) return `This ${item} doesn't exist anymore`
  return null
}
