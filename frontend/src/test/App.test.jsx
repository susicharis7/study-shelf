import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { getMe } from '../services/api'
import { useLogin } from '../stores/login'
import {
  answers,
  COURSES,
  loginPage,
  logOut,
  NOT_LOGGED_IN,
  note,
  notesPage,
  openApp,
  PASSWORD,
  registerPage,
  requests,
  resetApi,
  submitForm,
  USER,
} from './fakeApi'

beforeEach(resetApi)

test('a reload keeps the user logged in, and the request carries the cookie', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')

  expect(await notesPage()).toBeInTheDocument()
  expect(screen.getByText('Your shelf is empty')).toBeInTheDocument()
  const [{ credentials, signal }] = requests('GET /auth/me')
  expect(credentials).toBe('include')
  // Without it, a request that hangs would never end.
  expect(signal).toBeInstanceOf(AbortSignal)
})

test('a visitor goes to the login page, then back to the page they wanted', async () => {
  answers({ 'POST /auth/login': [200, USER] })
  const pagesBefore = window.history.length
  openApp('/?from=a-link')
  await loginPage()
  expect(window.location.pathname).toBe('/login')

  submitForm('Log in')

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname + window.location.search).toBe('/?from=a-link')
  expect(JSON.parse(requests('POST /auth/login')[0].body)).toEqual({
    email: USER.email,
    password: PASSWORD,
  })
  // The Back button must not lead to a page that sends the user forward again.
  expect(window.history.length).toBe(pagesBefore)
})

test('the wanted page is kept on the way between login and register', async () => {
  answers({ 'POST /auth/register': [201, USER] })
  openApp('/?from=a-link')
  await loginPage()
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await registerPage()
  fireEvent.click(screen.getByRole('link', { name: 'Log in' }))
  await loginPage()
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await registerPage()

  submitForm('Create account')

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.search).toBe('?from=a-link')
})

test.each(['/login', '/register', '/unknown'])('a logged-in user leaves %s', async (address) => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp(address)

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')
})

test('a visitor at an unknown address goes to the login page', async () => {
  openApp('/unknown')

  expect(await loginPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
})

test('coming back to the tab shows the login page after another tab logged out', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()

  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  fireEvent.focus(window)

  expect(await loginPage()).toBeInTheDocument()
})

test('coming back to the tab shows the user who logged in on another tab', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()

  answers({ 'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }] })
  fireEvent(document, new Event('visibilitychange'))

  expect(await screen.findByText('second@example.com')).toBeInTheDocument()
  expect(screen.queryByText(USER.email)).not.toBeInTheDocument()
})

test('coming back to the tab changes nothing when the API does not answer', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()

  answers({ 'GET /auth/me': undefined })
  await act(() => useLogin.getState().refresh())

  expect(screen.getByText(USER.email)).toBeInTheDocument()
})

test.each([
  ['401', NOT_LOGGED_IN],
  ['200', [200, { id: 'a-third-id', email: 'third@example.com' }]],
])('a late %s answer does not change a newer login', async (_, lateAnswer) => {
  const email = 'second@example.com'
  let answerLate
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()
  answers({
    'GET /auth/me': new Promise((resolve) => (answerLate = resolve)),
    'POST /auth/login': [200, { id: 'another-id', email }],
  })
  const refresh = useLogin.getState().refresh()
  await act(() => useLogin.getState().logIn(email, PASSWORD))

  answerLate(lateAnswer)
  await act(() => refresh)

  expect(screen.getByText(email)).toBeInTheDocument()
})

test('an expired login returns to the login page', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()

  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))

  expect(await loginPage()).toBeInTheDocument()
})

test('an expired login returns to the open page, but logging out forgets it', async () => {
  const course = () => screen.findByRole('heading', { name: 'Databases' })
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'POST /auth/login': [200, USER],
    'POST /auth/logout': [204, null],
  })
  openApp('/courses/5')
  await course()

  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))
  await loginPage()
  submitForm('Log in')
  expect(await course()).toBeInTheDocument()

  logOut()
  await loginPage()
  submitForm('Log in')
  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')

  // Only that one login forgets the page.
  fireEvent.click(await screen.findByRole('link', { name: /Databases/ }))
  await course()
  await act(() => getMe().catch(() => {}))
  await loginPage()
  submitForm('Log in')
  expect(await course()).toBeInTheDocument()
})

test('logging out forgets the page even if another request notices it first', async () => {
  let confirm
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'POST /auth/login': [200, USER],
    'POST /auth/logout': new Promise((resolve) => (confirm = resolve)),
  })
  openApp('/courses/5')
  await screen.findByRole('heading', { name: 'Databases' })
  logOut()
  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))
  await loginPage()
  await act(async () => confirm([204, null]))

  submitForm('Log in')

  expect(await notesPage()).toBeInTheDocument()
})

test('a logout that fails does not forget the page', async () => {
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'POST /auth/login': [200, USER],
  })
  openApp('/courses/5')
  await screen.findByRole('heading', { name: 'Databases' })
  logOut()
  await screen.findByRole('alert')
  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))
  await loginPage()

  submitForm('Log in')

  expect(await screen.findByRole('heading', { name: 'Databases' })).toBeInTheDocument()
})

test('the next user never sees the courses of the one before, even in a late answer', async () => {
  let answerLate
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'POST /auth/login': [200, { id: 'another-id', email: 'second@example.com' }],
    'POST /auth/logout': [204, null],
  })
  openApp('/')
  await screen.findByRole('link', { name: /Databases/ })
  answers({ 'GET /courses': new Promise((resolve) => (answerLate = resolve)) })
  fireEvent.focus(window)
  logOut()
  await loginPage()

  // The second user's own courses are still loading when the old answer arrives.
  answers({ 'GET /courses': new Promise(() => {}) })
  submitForm('Log in')
  await notesPage()
  expect(screen.queryByText('Databases')).not.toBeInTheDocument()
  await act(async () => answerLate([200, COURSES]))

  expect(screen.queryByText('Databases')).not.toBeInTheDocument()
  expect(screen.getByText('Loading your shelf…')).toBeInTheDocument()
})

test('after an expired login, only the same user returns to the open page', async () => {
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'POST /auth/login': [200, { id: 'another-id', email: 'second@example.com' }],
  })
  openApp('/courses/5')
  await screen.findByRole('heading', { name: 'Databases' })
  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  fireEvent.focus(window)
  await loginPage()

  submitForm('Log in')

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')
})

test('the courses of another user are not shown while it is unclear who is logged in', async () => {
  answers({ 'GET /auth/me': [200, USER], 'GET /courses': [200, COURSES] })
  openApp('/')
  await screen.findByRole('link', { name: /Databases/ })

  // Another tab logged in a second user, but the answer about the login gets lost.
  answers({
    'GET /auth/me': undefined,
    'GET /courses': [200, [{ id: 30, name: 'Private plans', note_count: 0 }]],
  })
  await act(async () => fireEvent.focus(window))
  await act(() => useLogin.getState().refresh())

  expect(requests('GET /courses')).toHaveLength(1)
  expect(screen.queryByText('Private plans')).not.toBeInTheDocument()
})

/** The name of the tab changes a moment after the page. */
const tab = (name) => waitFor(() => expect(document.title).toBe(name))

test('the browser tab shows which page is open', async () => {
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /notes/31': [200, { ...note(31, { title: 'Joins' }), body: 'Rows' }],
    'GET /notes/32': [404, {}],
  })
  const { unmount } = openApp('/')
  await tab('All notes · Study Shelf')
  fireEvent.click(await screen.findByRole('link', { name: /Databases/ }))
  await tab('Databases · Study Shelf')
  fireEvent.click(screen.getByRole('link', { name: 'Ask' }))
  await tab('Ask · Study Shelf')
  unmount()

  const { unmount: closeNote } = openApp('/notes/31')
  await tab('Joins · Study Shelf')
  closeNote()
  const { unmount: closeMissing } = openApp('/notes/32')
  await tab('Note not found · Study Shelf')
  closeMissing()

  openApp('/confirm-email')
  await tab("This link doesn't work any more · Study Shelf")
})

test('the browser tab of a visitor says log in, and a slow start says only Study Shelf', async () => {
  let answer
  answers({ 'GET /auth/me': new Promise((resolve) => (answer = resolve)) })
  openApp('/tags')
  await tab('Study Shelf')

  answer(NOT_LOGGED_IN)
  await loginPage()
  await tab('Log in · Study Shelf')
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await registerPage()
  await tab('Create an account · Study Shelf')
})
