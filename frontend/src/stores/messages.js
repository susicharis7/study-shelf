import { create } from 'zustand'
import { UNREACHABLE } from '../services/api'
import { useLogin } from './login'

const SHOWN_MS = 5000
const MOST = 3

let lastId = 0

/**
 * What just happened, newest first: `{ id, kind, text }`, where `kind` is success or error.
 * `windows` counts the open windows, because only the top one can show messages then.
 */
export const useMessages = create(() => ({ list: [], windows: 0 }))

const keepOnly = (test) => useMessages.setState(({ list }) => ({ list: list.filter(test) }))

export const closeMessage = (id) => keepOnly((message) => message.id !== id)

function show(kind, text) {
  const id = ++lastId
  // The same message twice would only look like an old one.
  keepOnly((message) => message.text !== text)
  useMessages.setState(({ list }) => ({ list: [{ id, kind, text }, ...list].slice(0, MOST) }))
  return id
}

/** Goes away after 5 seconds. */
export function showSuccess(text) {
  const id = show('success', text)
  setTimeout(() => closeMessage(id), SHOWN_MS)
}

/**
 * Stays until the student closes it or tries again. After an expired login there is none, because
 * the login page is the message.
 */
export function showError(error, text = UNREACHABLE) {
  if (error?.status !== 401) show('error', text)
}

/** For the start of each new attempt. */
export const clearErrors = () => keepOnly(({ kind }) => kind !== 'error')

// The next student must not see what this one did.
useLogin.subscribe((now, before) => {
  if (now.user?.id !== before.user?.id) useMessages.setState({ list: [] })
})
