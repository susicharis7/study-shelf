import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { vi } from 'vitest'
import App from '../App'
import { useChat } from '../stores/chat'
import { dropAllDrafts } from '../stores/drafts'
import { useLogin } from '../stores/login'
import { useMessages } from '../stores/messages'
import { useShelf } from '../stores/shelf'

export const USER = { id: '6f1c1f0e-0000-4000-8000-000000000001', email: 'student@example.com' }
export const PASSWORD = 'a long enough password'
/** As the API sends them: sorted by name. Databases was created first. */
export const COURSES = [
  { id: 8, name: 'AI-Driven Software Engineering', note_count: 2 },
  { id: 5, name: 'Databases', note_count: 3 },
  { id: 12, name: 'Networks', note_count: 0 },
  { id: 9, name: 'Software Architecture', note_count: 1 },
]
export const TAGS = [
  { id: 3, name: 'Exam', note_count: 4 },
  { id: 7, name: 'Practice', note_count: 1 },
  { id: 4, name: 'Reading', note_count: 0 },
]
export const NOT_LOGGED_IN = [401, { detail: 'Not logged in' }]

/** A note as the list sends it. */
export function note(id, changes) {
  return {
    id,
    course_id: 5,
    title: `Note ${id}`,
    preview: `Text of note ${id}`,
    has_more: false,
    status: 'to_study',
    review_due_date: null,
    tags: [],
    ...changes,
  }
}

let api

function nameOf(url, method) {
  return `${method} ${url.replace('http://api.test/api', '')}`
}

/**
 * Starts a test as a visitor with an empty shelf. A list of notes is empty until it is set.
 * Every other request without a set answer fails, like an API that is down.
 */
export function resetApi() {
  dropAllDrafts()
  useChat.setState(useChat.getInitialState())
  useLogin.setState(useLogin.getInitialState())
  useShelf.setState(useShelf.getInitialState())
  useMessages.setState(useMessages.getInitialState())
  api = { 'GET /auth/me': NOT_LOGGED_IN, 'GET /courses': [200, []], 'GET /tags': [200, []] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, { method }) => {
      const name = nameOf(url, method)
      const noNotes = /^GET \/notes(\?|$)/.test(name) && [200, { items: [], total: 0 }]
      const answer = await (name in api ? api[name] : noNotes)
      if (!answer) throw new TypeError('Failed to fetch')
      const [status, body] = answer
      return new Response(body && JSON.stringify(body), { status })
    }),
  )
}

/** Sets what the API answers, for example `{ 'GET /auth/me': [200, USER] }`. */
export function answers(changes) {
  Object.assign(api, changes)
}

/** The `422` answer that refuses these fields. */
export function refused(...fields) {
  return [422, { detail: fields.map((field) => ({ type: 'x', loc: ['body', field], msg: 'x' })) }]
}

/** The options of every request that was sent to this endpoint. */
export function requests(name) {
  return fetch.mock.calls
    .filter(([url, { method }]) => nameOf(url, method) === name)
    .map(([, options]) => options)
}

export function openApp(address) {
  window.history.replaceState(null, '', address)
  return render(createElement(App))
}

export const click = (role, name) => fireEvent.click(screen.getByRole(role, { name }))

/** Types a name into the open window and saves it. */
export function saveName(name) {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.submit(screen.getByLabelText('Name').form)
}

export const pressEsc = () =>
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))

export function submitForm(button) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: USER.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: PASSWORD } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

export const loginPage = () => screen.findByRole('button', { name: 'Log in' })
export const registerPage = () => screen.findByRole('button', { name: 'Create account' })
export const logOut = () => fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
export const notesPage = () => screen.findByRole('heading', { name: 'All notes' })
