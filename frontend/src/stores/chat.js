import { create } from 'zustand'
import * as api from '../services/api'
import { useLogin } from './login'

/** The API accepts this many earlier questions. */
const REMEMBERED = 4
const NOTHING = { owner: null, turns: [], typed: '' }

let lastId = 0

/**
 * The chat with Ask, only in memory and only for the student who wrote it. `typed` is the question
 * that is not sent yet. Each turn has a question, and its `status` is waiting, failed or answered.
 * A turn with `sources` has an answer, also when sending it again failed.
 */
export const useChat = create((set, get) => {
  /** Does nothing for a turn that is gone, for example after **New chat** or logging out. */
  const change = (id, values) =>
    set(({ turns }) => ({
      turns: turns.map((turn) => (turn.id === id ? { ...turn, ...values } : turn)),
    }))

  async function send(id) {
    const { turns } = get()
    const place = turns.findIndex((turn) => turn.id === id)
    const { question } = turns[place]
    // Without its own old answer, when a question is sent again
    const history = turns
      .slice(0, place)
      .filter(({ sources }) => sources)
      .slice(-REMEMBERED)
      .map(({ question, answer }) => ({ question, answer }))
    change(id, { status: 'waiting' })
    try {
      const { answer, sources, notes_left: notesLeft } = await api.ask(question, history)
      change(id, { status: 'answered', answer, sources, notesLeft })
    } catch (error) {
      change(id, { status: 'failed', error: error.status })
    }
  }

  return {
    ...NOTHING,

    type(typed) {
      set({ owner: useLogin.getState().user.id, typed })
    },

    ask(question) {
      const id = ++lastId
      const owner = useLogin.getState().user.id
      set(({ turns }) => ({ owner, turns: [...turns, { id, question }], typed: '' }))
      return send(id)
    },

    tryAgain: send,

    clear() {
      set(NOTHING)
    },
  }
})

// After an expired login, the same student finds the chat again. **Log out** removes it.
useLogin.subscribe(({ user, forgetPage }) => {
  const { owner, clear } = useChat.getState()
  if (user ? user.id !== owner : forgetPage) clear()
})
