import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createKey, deleteKey, getKeys } from '../../services/api'

const START = { status: 'loading', keys: [] }

/** The student's access keys, newest first. `status` is loading, failed or ready. */
export function useKeys() {
  const [list, setList] = useState(START)
  // Only the newest request may change the list.
  const newest = useRef(0)

  const load = useCallback(() => {
    const request = ++newest.current
    getKeys().then(
      (keys) => request === newest.current && setList({ status: 'ready', keys }),
      // A list that is already there stays.
      () =>
        request === newest.current &&
        setList((now) => (now.status === 'ready' ? now : { ...START, status: 'failed' })),
    )
  }, [])

  useEffect(load, [load])

  function tryAgain() {
    setList(START)
    load()
  }

  /**
   * Runs `update` when the API confirms the change, then loads the list again. After an error too:
   * the change can be saved although its answer got lost.
   */
  async function change(request, update) {
    try {
      const answer = await request
      // Drawn before the window closes, so that the window knows if the button that opened it is
      // gone, and the keyboard continues in the right place.
      flushSync(() => setList(({ status, keys }) => ({ status, keys: update(keys, answer) })))
      return answer
    } finally {
      load()
    }
  }

  /** Returns the key itself. It is not kept in the list. */
  async function add(name) {
    const { key } = await change(createKey(name), (keys, { id, name, created_at }) => [
      { id, name, created_at },
      ...keys,
    ])
    return key
  }

  function remove(id) {
    const request = deleteKey(id).catch((error) => {
      // Already removed, for example in another tab, is what the student wanted.
      if (error.status !== 404) throw error
    })
    return change(request, (keys) => keys.filter((key) => key.id !== id))
  }

  return { ...list, tryAgain, add, remove }
}
