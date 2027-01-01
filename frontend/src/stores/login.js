import { create } from 'zustand'
import * as api from '../services/api'

const LOGGED_OUT = { status: 'loggedOut', user: null }

/**
 * Who is logged in. `status` is checking, unreachable, loggedOut or loggedIn.
 * `forgetPage` is true from **Log out** on: the next login must not open the page that was open.
 * `expiredFor` is the ID of the user whose login ended in another way. Only they return to it.
 */
export const useLogin = create((set, get) => ({
  status: 'checking',
  user: null,
  forgetPage: false,
  expiredFor: null,

  async check() {
    set({ status: 'checking' })
    try {
      set({ status: 'loggedIn', user: await api.getMe() })
    } catch (error) {
      set(error.status === 401 ? LOGGED_OUT : { status: 'unreachable', user: null })
    }
  },

  /**
   * Looks for a login that changed in another tab. Without an answer, nothing changes.
   * Returns whether the same user is still logged in.
   */
  async refresh() {
    const before = get().user
    const user = await api.getMe().catch(() => null)
    if (!user || get().user !== before) return false
    if (user.id === before?.id) return true
    set({ status: 'loggedIn', user })
    return false
  },

  async logIn(email, password) {
    set({ status: 'loggedIn', user: await api.logIn(email, password), forgetPage: false })
  },

  async register(email, password) {
    set({ status: 'loggedIn', user: await api.register(email, password), forgetPage: false })
  },

  /** Throws when the API doesn't confirm it. */
  async logOut() {
    // Set first, because another request can notice the logout before the answer arrives.
    set({ forgetPage: true })
    try {
      await api.logOut()
      set(LOGGED_OUT)
    } catch (error) {
      if (get().user) set({ forgetPage: false })
      throw error
    }
  },
}))

/** Returns whether the user of this moment is still logged in, for answers that arrive late. */
export function rememberUser() {
  const id = useLogin.getState().user?.id
  return () => useLogin.getState().user?.id === id
}

// An expired login can show up in any request, so every 401 ends up here.
// It only counts if the same user is still logged in when the answer arrives.
api.onRequest(() => {
  const { user } = useLogin.getState()
  return () => {
    if (useLogin.getState().user !== user) return
    useLogin.setState({ ...LOGGED_OUT, expiredFor: user?.id ?? null })
  }
})
