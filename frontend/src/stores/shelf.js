import { create } from 'zustand'
import * as api from '../services/api'
import { useLogin } from './login'
import { showSuccess } from './messages'

export const COURSE_NAME_LENGTH = 100
export const TAG_NAME_LENGTH = 50
/** For one note, and for the filters. */
export const MAX_TAGS = 20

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

const nameOf = (items, id) => items.find((item) => item.id === id)?.name
const remove = (items, id) => items.filter((item) => item.id !== id)
/** Adds the item in its place. It can already be there, with an old name or from another load. */
const put = (items, item) =>
  [...remove(items, item.id), item].sort((a, b) => a.name.localeCompare(b.name))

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

  createCourse(name) {
    return change(api.createCourse(name), `Course “${name}” added`, (course) => ({
      courses: withColors(put(get().courses, course)),
    }))
  },

  renameCourse(id, name) {
    return change(api.renameCourse(id, name), `Course “${name}” renamed`, (course) => ({
      courses: withColors(put(get().courses, course)),
    }))
  },

  deleteCourse(id) {
    const text = `Course “${nameOf(get().courses, id)}” deleted`
    return change(gone(api.deleteCourse(id)), text, () => ({
      courses: withColors(remove(get().courses, id)),
    }))
  },

  createTag(name) {
    return change(api.createTag(name), `Tag “${name}” added`, (tag) => ({
      tags: put(get().tags, tag),
    }))
  },

  renameTag(id, name) {
    return change(api.renameTag(id, name), `Tag “${name}” renamed`, (tag) => ({
      tags: put(get().tags, tag),
    }))
  },

  deleteTag(id) {
    const text = `Tag “${nameOf(get().tags, id)}” deleted`
    return change(gone(api.deleteTag(id)), text, () => ({ tags: remove(get().tags, id) }))
  },

  /** Creates a note without `id`. The numbers of notes change too, so both lists load again. */
  saveNote(id, values) {
    const request = id ? api.changeNote(id, values) : api.createNote(values)
    return change(request, 'Note saved', () => ({}))
  },

  deleteNote(id) {
    return change(gone(api.deleteNote(id)), 'Note deleted', () => ({}))
  },
}))

/**
 * Shows a change and says `text` as soon as the API confirms it, then loads both lists again. After an error too:
 * it can mean that another tab changed something, or that only the answer got lost.
 * Returns the answer, or null when another user has logged in meanwhile.
 */
async function change(request, text, update) {
  const userId = useLogin.getState().user?.id
  const sameUser = () => useLogin.getState().user?.id === userId
  try {
    const answer = await request
    if (!sameUser()) return null
    useShelf.setState(update(answer))
    showSuccess(text)
    return answer
  } finally {
    if (sameUser()) useShelf.getState().load()
  }
}

/** An item that was already deleted, for example in another tab, is what the student wanted. */
function gone(request) {
  return request.then(
    () => true,
    (error) => {
      if (error.status !== 404) throw error
      return true
    },
  )
}

// The next user must never see this shelf, not even in an answer that arrives late.
useLogin.subscribe((now, before) => {
  if (now.user?.id === before.user?.id) return
  lastLoad++
  useShelf.setState(EMPTY)
})
