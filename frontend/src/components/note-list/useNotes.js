import { useCallback, useEffect, useRef, useState } from 'react'
import { getNotes } from '../../services/api'

const START = { items: [], total: 0, more: 'idle' }

/**
 * The notes of one course, or of all courses, that match the filters. `status` is loading, failed
 * or ready. While other filters load, the old notes stay. `more` is the state of **Load more**:
 * idle, loading or failed.
 */
export function useNotes({ courseId, status, tagIds }) {
  // As text, so the same filters are never loaded twice.
  const wanted = JSON.stringify({ courseId, status, tagIds })
  const [list, setList] = useState(START)
  // Only the newest request may change the list.
  const newest = useRef(0)

  const load = useCallback(() => {
    const request = ++newest.current
    const show = (answer) =>
      request === newest.current && setList({ ...START, ...answer, loaded: wanted })
    getNotes(JSON.parse(wanted)).then(
      ({ items, total }) => show({ status: 'ready', items, total }),
      () => show({ status: 'failed' }),
    )
  }, [wanted])

  useEffect(load, [load])

  function tryAgain() {
    setList(START)
    load()
  }

  function loadMore() {
    if (list.more === 'loading') return
    const request = ++newest.current
    const { items: old } = list
    setList({ ...list, more: 'loading', focusOn: undefined })
    getNotes({ courseId, status, tagIds, offset: old.length }).then(
      ({ items, total }) => {
        if (request !== newest.current) return
        // Notes were added or deleted meanwhile, so this part doesn't fit to the one before.
        if (total !== list.total) return load()
        // A change in another tab can move a note into this part that is already shown.
        const shown = new Set(old.map(({ id }) => id))
        const added = items.filter(({ id }) => !shown.has(id))
        setList({
          ...list,
          more: 'idle',
          items: [...old, ...added],
          // Nothing new means that this was the end, whatever the total says.
          total: added.length ? total : old.length,
          // The first new note, or the last old one.
          focusOn: added.length ? old.length : old.length - 1,
        })
      },
      () => request === newest.current && setList({ ...list, more: 'failed' }),
    )
  }

  return { ...list, status: list.loaded === wanted ? list.status : 'loading', tryAgain, loadMore }
}
