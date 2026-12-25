import { useCallback, useEffect, useRef, useState } from 'react'
import { getNotes } from '../../services/api'

const START = { status: 'loading', items: [], total: 0, more: 'idle' }

/**
 * The notes of one course, or of all courses. `status` is loading, failed or ready.
 * `more` is the state of **Load more**: idle, loading or failed.
 */
export function useNotes(courseId) {
  const [list, setList] = useState(START)
  // Only the newest request may change the list.
  const newest = useRef(0)

  const load = useCallback(() => {
    const request = ++newest.current
    getNotes({ courseId }).then(
      ({ items, total }) =>
        request === newest.current && setList({ ...START, status: 'ready', items, total }),
      () => request === newest.current && setList({ ...START, status: 'failed' }),
    )
  }, [courseId])

  useEffect(load, [load])

  function tryAgain() {
    setList(START)
    load()
  }

  function loadMore() {
    if (list.more === 'loading') return
    const request = ++newest.current
    const { items: old } = list
    setList({ ...list, more: 'loading' })
    getNotes({ courseId, offset: old.length }).then(
      ({ items, total }) => {
        if (request !== newest.current) return
        // A change in another tab can move a note into this part that is already shown.
        const shown = new Set(old.map(({ id }) => id))
        const added = items.filter(({ id }) => !shown.has(id))
        setList({
          ...START,
          status: 'ready',
          items: [...old, ...added],
          // Nothing new means that this was the end, whatever the total says.
          total: added.length ? total : old.length,
          firstAdded: added.length ? old.length : undefined,
        })
      },
      () => request === newest.current && setList({ ...list, more: 'failed' }),
    )
  }

  return { ...list, tryAgain, loadMore }
}
