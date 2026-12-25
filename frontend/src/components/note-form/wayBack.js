import { useLocation, useNavigate } from 'react-router'
import { say } from '../../stores/notice'

/** For a link to the form: the page to come back to, with its filters. */
export function useWayBack() {
  const { pathname, search } = useLocation()
  return { from: pathname + search }
}

/** In the form: goes back to that page, and says `text` there. */
export function useLeave() {
  const from = useLocation().state?.from ?? '/'
  const navigate = useNavigate()

  return (text) => {
    if (text) say(text)
    // `replace` keeps the finished form out of the Back button.
    navigate(from, { replace: true })
  }
}
