import { useCallback, useEffect, useRef, useState } from 'react'
import { getDailyEmail, sendConfirmLink, setDailyEmail, UNREACHABLE } from '../../services/api'
import { rememberUser } from '../../stores/login'
import { showSuccess, startAttempt } from '../../stores/messages'
import { useComeBack } from '../../stores/useComeBack'

/**
 * The switch of the daily email.
 * `status` is loading, failed or ready. `link` is null, or one of these:
 * - earlier: the student asked for one before opening this page, so nobody knows if it arrived
 * - sending, sent, failed or noneLeft: what happened to the last one from this page
 */
export function useDailyEmail() {
  const [status, setStatus] = useState('loading')
  const [saved, setSaved] = useState({ on: false, confirmed: false })
  // Where the student just moved the switch, until the API has answered
  const [wanted, setWanted] = useState(null)
  const [link, setLink] = useState(null)
  // Only the newest answer counts.
  const newest = useRef(0)

  /** Returns the state that the API has now, or null without an answer. */
  const load = useCallback(() => {
    const request = ++newest.current
    return getDailyEmail()
      .catch(() => null)
      .then((answer) => {
        if (request === newest.current) {
          if (answer) {
            setSaved(answer)
            if (answer.on && !answer.confirmed) setLink((now) => now ?? 'earlier')
          }
          // A switch that is already there stays.
          setStatus((now) => (answer || now === 'ready' ? 'ready' : 'failed'))
        }
        return answer
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // The link is often opened in another tab.
  const comeBack = useCallback(() => {
    // It can be the next day, with new links.
    setLink((now) => (now === 'noneLeft' ? 'earlier' : now))
    load()
  }, [load])
  useComeBack(comeBack)

  function tryAgain() {
    setStatus('loading')
    load()
  }

  async function sendLink() {
    if (link === 'sending') return
    setLink('sending')
    try {
      await sendConfirmLink()
      setLink('sent')
    } catch (error) {
      if (error.status === 409) {
        // Usually confirmed or turned off in another tab, and then no link is needed.
        const now = await load()
        setLink(now && !(now.on && !now.confirmed) ? null : 'earlier')
      } else {
        setLink(error.status === 429 ? 'noneLeft' : 'failed')
      }
    }
  }

  async function turn(on) {
    if (wanted !== null) return
    setWanted(on)
    const sameUser = rememberUser()
    const showError = startAttempt()
    let problem
    const answer = await setDailyEmail(on).catch((error) => {
      problem = error
      // The change can be saved although its answer got lost.
      return load()
    })
    setWanted(null)
    // The next student must not get the message or the link of this one.
    if (!sameUser()) return
    if (answer) {
      newest.current++
      setSaved(answer)
    }
    if (answer?.on === on) showSuccess(`Daily email turned ${on ? 'on' : 'off'}`)
    else showError(problem, `Your change wasn't saved. ${UNREACHABLE}`)
    // Not again after a quick off and on: a student gets only 3 links a day.
    const hasLink = link === 'sent' || link === 'earlier'
    if (on && answer?.on && !answer.confirmed && !hasLink) sendLink()
  }

  return {
    status,
    on: wanted ?? saved.on,
    saving: wanted !== null,
    waiting: saved.on && wanted !== false && !saved.confirmed,
    link,
    tryAgain,
    turn,
    sendLink,
  }
}
