import { create } from 'zustand'
import * as api from '../services/api'
import { useLogin } from './login'

export const COURSE_NAME_LENGTH = 100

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

const byName = (a, b) => a.name.localeCompare(b.name)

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

  async createCourse(name) {
    return change(api.createCourse(name), (course) => ({
      courses: withColors([...get().courses, course].sort(byName)),
    }))
  },

  async renameCourse(id, name) {
    return change(api.renameCourse(id, name), (course) => ({
      courses: withColors(
        get()
          .courses.map((one) => (one.id === id ? course : one))
          .sort(byName),
      ),
    }))
  },

  async deleteCourse(id) {
    return change(gone(api.deleteCourse(id)), () => ({
      courses: withColors(get().courses.filter((one) => one.id !== id)),
    }))
  },
}))

/**
 * Shows a change as soon as the API confirms it, then loads both lists again. After an error too:
 * it can mean that another tab changed something, or that only the answer got lost.
 * Returns the answer, or null when another user has logged in meanwhile.
 */
async function change(request, update) {
  const userId = useLogin.getState().user?.id
  const sameUser = () => useLogin.getState().user?.id === userId
  try {
    const answer = await request
    if (!sameUser()) return null
    useShelf.setState(update(answer))
    return answer
  } finally {
    if (sameUser()) useShelf.getState().load()
  }
}

/** An item that was already deleted, for example in another tab, is what the student wanted. */
function gone(request) {
  return request.catch((error) => {
    if (error.status !== 404) throw error
  })
}

// The next user must never see this shelf, not even in an answer that arrives late.
useLogin.subscribe((now, before) => {
  if (now.user?.id === before.user?.id) return
  lastLoad++
  useShelf.setState(EMPTY)
})
