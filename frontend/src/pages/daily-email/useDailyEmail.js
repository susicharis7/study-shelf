import { useCallback, useEffect, useRef, useState } from 'react'
import { getDailyEmail, sendConfirmLink, setDailyEmail } from '../../services/api'
import { useComeBack } from '../../stores/useComeBack'

/**
 * The switch of the daily email.
 * `status` is loading, failed or ready. `link` is null until this page asks for one, then sending,
 * sent, failed or noneLeft. `notSaved` is true when the last click on the switch changed nothing.
 */
export function useDailyEmail() {
  const [status, setStatus] = useState('loading')
  const [saved, setSaved] = useState({ on: false, confirmed: false })
  // Where the student just moved the switch, until the API has answered
  const [wanted, setWanted] = useState(null)
  const [notSaved, setNotSaved] = useState(false)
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
          if (answer) setSaved(answer)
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
  useComeBack(load)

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
        setLink(now?.on && !now.confirmed ? 'failed' : null)
      } else {
        setLink(error.status === 429 ? 'noneLeft' : 'failed')
      }
    }
  }

  async function turn(on) {
    if (wanted !== null) return
    setWanted(on)
    setNotSaved(false)
    // A change can be saved although its answer got lost.
    const answer = await setDailyEmail(on).catch(load)
    if (answer) {
      newest.current++
      setSaved(answer)
    }
    setNotSaved(answer?.on !== on)
    setWanted(null)
    // Not again after a quick off and on: a student gets only 3 links a day.
    if (on && answer?.on && !answer.confirmed && link !== 'sent') sendLink()
  }

  return {
    status,
    on: wanted ?? saved.on,
    saving: wanted !== null,
    notSaved,
    waiting: saved.on && wanted !== false && !saved.confirmed,
    link,
    tryAgain,
    turn,
    sendLink,
  }
}
