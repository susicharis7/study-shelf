import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { say } from '../../stores/notice'

/** For a link to the form: the page to come back to, with its filters. */
export function useWayBack() {
  const { pathname, search } = useLocation()
  return { from: pathname + search }
}

/** In the form: goes back to that page, and says `text` there. Doesn't move a student who left. */
export function useLeave() {
  const from = useLocation().state?.from ?? '/'
  const navigate = useNavigate()
  const open = useRef(false)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  return (text) => {
    if (text) say(text)
    // `replace` keeps the finished form out of the Back button.
    if (open.current) navigate(from, { replace: true })
  }
}
