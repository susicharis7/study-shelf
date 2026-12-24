import { create } from 'zustand'
import * as api from '../services/api'

const LOGGED_OUT = { status: 'loggedOut', user: null }

/** Who is logged in. `status` is checking, unreachable, loggedOut or loggedIn. */
export const useLogin = create((set) => ({
  status: 'checking',
  user: null,

  async check() {
    set({ status: 'checking' })
    try {
      set({ status: 'loggedIn', user: await api.getMe() })
    } catch (error) {
      set(error.status === 401 ? LOGGED_OUT : { status: 'unreachable', user: null })
    }
  },

  async logIn(email, password) {
    set({ status: 'loggedIn', user: await api.logIn(email, password) })
  },

  async register(email, password) {
    set({ status: 'loggedIn', user: await api.register(email, password) })
  },

  /** Throws when it fails. The user is then still logged in. */
  async logOut() {
    await api.logOut()
    set(LOGGED_OUT)
  },
}))

// An expired login can show up in any request, so every 401 ends up here.
api.onLoggedOut(() => useLogin.setState(LOGGED_OUT))
