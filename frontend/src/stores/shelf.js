import { create } from 'zustand'
import * as api from '../services/api'
import { useLogin } from './login'

const COLORS = ['bg-red', 'bg-blue', 'bg-green']
const EMPTY = { status: 'loading', courses: [], tags: [] }

let lastLoad = 0

/** The colors take turns in the order the courses were created. A newer course has a higher ID. */
function withColors(courses) {
  const ids = courses.map(({ id }) => id).sort((a, b) => a - b)
  return courses.map((course) => ({
    ...course,
    color: COLORS[ids.indexOf(course.id) % COLORS.length],
  }))
}

/** The student's courses and tags. `status` is loading, failed or ready. */
export const useShelf = create((set, get) => ({
  ...EMPTY,

  /** Loads both again. If that fails, the lists that are already there stay. */
  async load() {
    const thisLoad = ++lastLoad
    if (get().status === 'failed') set({ status: 'loading' })
    try {
      const [courses, tags] = await Promise.all([api.getCourses(), api.getTags()])
      if (thisLoad === lastLoad) set({ status: 'ready', courses: withColors(courses), tags })
    } catch {
      if (thisLoad === lastLoad && get().status !== 'ready') set({ status: 'failed' })
    }
  },
}))

// The next user must never see this shelf, not even in an answer that arrives late.
useLogin.subscribe((now, before) => {
  if (now.user?.id === before.user?.id) return
  lastLoad++
  useShelf.setState(EMPTY)
})
