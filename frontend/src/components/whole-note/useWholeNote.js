import { useEffect, useState } from 'react'
import { getNote } from '../../services/api'

/**
 * Loads one note with its whole text. `problem` is missing when the note was deleted or belongs to
 * someone else, and failed when the API does not answer.
 */
export function useWholeNote(id) {
  const [note, setNote] = useState(null)
  const [problem, setProblem] = useState(null)
  const [attempt, setAttempt] = useState(1)

  useEffect(() => {
    let open = true
    getNote(id).then(
      (whole) => open && setNote(whole),
      // The API answers `422` for a number that is too long for an ID.
      ({ status }) => open && setProblem(status === 404 || status === 422 ? 'missing' : 'failed'),
    )
    return () => {
      open = false
    }
  }, [id, attempt])

  function tryAgain() {
    setProblem(null)
    setAttempt(attempt + 1)
  }

  return { note, problem, tryAgain }
}
