import { create } from 'zustand'
import * as api from '../services/api'

const LOGGED_OUT = { status: 'loggedOut', user: null }

/**
 * Who is logged in. `status` is checking, unreachable, loggedOut or loggedIn.
 * `forgetPage` is true after **Log out**: the next login must not open the page that was open.
 */
export const useLogin = create((set, get) => ({
  status: 'checking',
  user: null,
  forgetPage: false,

  async check() {
    set({ status: 'checking' })
    try {
      set({ status: 'loggedIn', user: await api.getMe() })
    } catch (error) {
      set(error.status === 401 ? LOGGED_OUT : { status: 'unreachable', user: null })
    }
  },

  /** Looks for a login that changed in another tab. Without an answer, nothing changes. */
  async refresh() {
    const before = get().user
    const user = await api.getMe().catch(() => null)
    if (user && user.id !== before?.id && get().user === before) set({ status: 'loggedIn', user })
  },

  async logIn(email, password) {
    set({ status: 'loggedIn', user: await api.logIn(email, password), forgetPage: false })
  },

  async register(email, password) {
    set({ status: 'loggedIn', user: await api.register(email, password), forgetPage: false })
  },

  /** Throws when the API doesn't confirm it. */
  async logOut() {
    await api.logOut()
    set({ ...LOGGED_OUT, forgetPage: true })
  },
}))

// An expired login can show up in any request, so every 401 ends up here.
// It only counts if the same user is still logged in when the answer arrives.
api.onRequest(() => {
  const { user } = useLogin.getState()
  return () => useLogin.getState().user === user && useLogin.setState(LOGGED_OUT)
})
