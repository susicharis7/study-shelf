import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { say } from '../../stores/notice'

/** For a link to the form: the page to come back to, with its filters and its own `state`. */
export function useWayBack() {
  const { pathname, search, state } = useLocation()
  return { from: pathname + search, before: state }
}

/**
 * In the form: goes back to that page, and says `text` there. Doesn't move a student who left.
 * `gone` is the page of a note that was just deleted. Then it goes to the page before that one.
 */
export function useLeave() {
  const { from = '/', before } = useLocation().state ?? {}
  const navigate = useNavigate()
  const open = useRef(false)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  return (text, gone) => {
    if (text) say(text)
    if (!open.current) return
    // `replace` keeps the finished form out of the Back button.
    // The address of the page can end with a slash.
    if (from.replace(/\/+$/, '') === gone) navigate(before?.fromAsk ? '/ask' : '/', { replace: true })
    else navigate(from, { replace: true, state: before })
  }
}
