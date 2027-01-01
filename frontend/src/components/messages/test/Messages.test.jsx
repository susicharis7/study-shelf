import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { quote } from '../../../services/names'
import { useLogin } from '../../../stores/login'
import { clearErrors, showError, showSuccess, useMessages } from '../../../stores/messages'
import { useShelf } from '../../../stores/shelf'
import {
  answers,
  click,
  COURSES,
  NOT_LOGGED_IN,
  note,
  openApp,
  PASSWORD,
  requests,
  resetApi,
  saveName,
  TAGS,
  USER,
} from '../../../test/fakeApi'
import Messages from '../Messages'

const SILENCE = "Study Shelf isn't answering. Check your connection and try again."

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /tags': [200, TAGS],
  })
})
afterEach(() => vi.useRealTimers())

const texts = () => useMessages.getState().list.map(({ text }) => text)
const failed = () => new TypeError('Failed to fetch')
const closeWithKeyboard = () => {
  act(() => screen.getByRole('button', { name: 'Close message' }).focus())
  click('button', 'Close message')
}
const inWindow = () => within(screen.getByRole('dialog'))

test('a success goes away after 5 seconds, and an error stays until it is closed', () => {
  vi.useFakeTimers()
  render(<Messages />)
  act(() => {
    showSuccess('Note saved')
    showError(failed())
  })
  act(() => vi.advanceTimersByTime(4999))
  expect(screen.getByText('Note saved')).toBeInTheDocument()

  act(() => vi.advanceTimersByTime(60_000))
  expect(screen.queryByText('Note saved')).not.toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent(SILENCE)

  click('button', 'Close message')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('at most 3 messages are shown, the newest first and none twice', () => {
  for (const text of ['One', 'Two', 'Three', 'Four', 'Three']) showSuccess(text)

  expect(texts()).toEqual(['Three', 'Four', 'Two'])
})

test('a long name is shortened, and an emoji counts as one letter', () => {
  expect(quote('Databases')).toBe('“Databases”')
  expect(quote('📚'.repeat(40))).toBe(`“${'📚'.repeat(40)}”`)
  expect(quote('📚'.repeat(41))).toBe(`“${'📚'.repeat(40)}…”`)
})

test('a new attempt removes errors, but not what worked', () => {
  showSuccess('Note saved')
  showError(failed())

  clearErrors()

  expect(texts()).toEqual(['Note saved'])
})

test('an expired login shows no error, and the next student sees no message', () => {
  useLogin.setState({ user: USER })
  showSuccess('Course “Databases” added')
  useLogin.setState({ user: null })
  expect(texts()).toEqual([])

  showError({ status: 401 })
  expect(texts()).toEqual([])
})

test.each([
  ['add', 'Add tag', 'POST /tags', [201, { id: 99, name: 'Week 1', note_count: 0 }], 'Tag “Week 1” added'],
  ['rename', 'Rename Exam', 'PATCH /tags/3', [200, { ...TAGS[0], name: 'Week 1' }], 'Tag “Week 1” renamed'],
])('a tag: %s', async (_, button, request, answer, text) => {
  answers({ [request]: answer })
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: button }))
  saveName('Week 1')

  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test.each([
  ['a tag', '/tags', 'Delete Exam', 'Delete tag', 'DELETE /tags/3', 'Tag “Exam” deleted'],
  ['a course', '/courses/12', 'Delete course', 'Delete course', 'DELETE /courses/12', 'Course “Networks” deleted'],
  ['a key', '/keys', 'Remove Laptop', 'Remove key', 'DELETE /keys/1', 'Access key “Laptop” removed'],
])('deleting %s says so', async (_, address, button, confirm, request, text) => {
  answers({
    [request]: [204, null],
    'GET /keys': [200, [{ id: 1, name: 'Laptop', created_at: '2027-01-01T10:00:00Z' }]],
  })
  openApp(address)
  fireEvent.click(await screen.findByRole('button', { name: button }))
  fireEvent.click(inWindow().getByRole('button', { name: confirm }))

  expect(await screen.findByText(text)).toBeInTheDocument()
})

test.each([
  ['added', 'Add course', 'POST /courses'],
  ['renamed', 'Rename course', 'PATCH /courses/12'],
])('a course was %s', async (done, button, request) => {
  answers({ [request]: [200, { id: 12, name: 'Biology', note_count: 0 }] })
  openApp('/courses/12')
  await screen.findByRole('heading', { name: 'Networks' })
  click('button', button)
  saveName('Biology')

  expect(await screen.findByText(`Course “Biology” ${done}`)).toBeInTheDocument()
})

test('an error is inside the open window, where it can be closed, and a new attempt removes it', async () => {
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Exam' }))
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))

  expect(await inWindow().findByRole('alert')).toHaveTextContent(SILENCE)
  // Only once: the page behind the window does not show it too.
  expect(screen.getAllByRole('alert')).toHaveLength(1)

  answers({ 'DELETE /tags/3': [204, null] })
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))
  expect(await screen.findByText('Tag “Exam” deleted')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('closing the window removes its error', async () => {
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Exam' }))
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))
  await inWindow().findByRole('alert')
  fireEvent.click(inWindow().getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('after closing a message, the keyboard goes back to where it was', async () => {
  openApp('/tags')
  const add = await screen.findByRole('button', { name: 'Add tag' })
  act(() => showError(failed()))
  act(() => add.focus())
  closeWithKeyboard()
  expect(add).toHaveFocus()

  // Without such a place, it continues at the start of the page.
  act(() => add.blur())
  act(() => showError(failed()))
  closeWithKeyboard()
  expect(screen.getByRole('main')).toHaveFocus()
})

test('after closing an error in a window, the keyboard stays in the window', async () => {
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: 'Rename Exam' }))
  const name = screen.getByLabelText('Name')
  act(() => name.blur())
  act(() => showError(failed()))
  closeWithKeyboard()

  expect(name).toHaveFocus()
})

test('the next student never sees what the one before did, not even in a late answer', async () => {
  let answer
  const late = new Promise((resolve) => (answer = resolve))
  answers({ 'PUT /daily-email': late, 'GET /daily-email': [200, { on: false, confirmed: false }] })
  openApp('/daily-email')
  fireEvent.click(await screen.findByRole('switch'))
  await act(async () => {
    useLogin.setState({ user: { id: 'next', email: 'next@example.com' } })
    answer([200, { on: true, confirmed: false }])
  })
  expect(texts()).toEqual([])
  expect(requests('POST /daily-email/link')).toHaveLength(0)
})

test.each([
  ['a removed key', 'Remove Laptop', 'Remove key', 'DELETE /keys/1', [204, null]],
  ['a key that is still there', 'Remove Laptop', 'Remove key', 'DELETE /keys/1', null],
  ['a key that was not added', 'Add key', 'Add key', 'POST /keys', null],
])('the next student does not see: %s', async (_, button, confirm, request, result) => {
  let answer
  answers({
    'GET /keys': [200, [{ id: 1, name: 'Laptop', created_at: '2027-01-01T10:00:00Z' }]],
    [request]: new Promise((resolve) => (answer = resolve)),
  })
  openApp('/keys')
  fireEvent.click(await screen.findByRole('button', { name: button }))
  const name = screen.queryByLabelText('Name')
  if (name) fireEvent.change(name, { target: { value: 'Work' } })
  fireEvent.click(inWindow().getByRole('button', { name: confirm }))
  await act(async () => {
    useLogin.setState({ user: { id: 'next', email: 'next@example.com' } })
    // Without a result, the request fails.
    answer(result)
  })

  expect(requests(request)).toHaveLength(1)
  expect(texts()).toEqual([])
})

test('a tag that another tab deleted meanwhile keeps its name in the message', async () => {
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Exam' }))
  await act(async () => useShelf.setState({ tags: [] }))
  answers({ 'DELETE /tags/3': [404, { detail: 'Not found' }] })
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))

  expect(await screen.findByText('Tag “Exam” deleted')).toBeInTheDocument()
})

test('a message that is shown again stays 5 seconds more', () => {
  vi.useFakeTimers()
  render(<Messages />)
  act(() => showSuccess('Note saved'))
  act(() => vi.advanceTimersByTime(4000))
  act(() => showSuccess('Note saved'))
  act(() => vi.advanceTimersByTime(4000))

  expect(screen.getByText('Note saved').closest('[aria-live="polite"]')).toBeInTheDocument()
})

test('a note that could not be saved shows an error and keeps its text', async () => {
  answers({ 'GET /notes': [200, { items: [note(1)], total: 1 }] })
  openApp('/notes/new')
  fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Joins' } })
  fireEvent.change(screen.getByLabelText('Course'), { target: { value: '5' } })
  click('button', 'Save note')

  expect(await screen.findByRole('alert')).toHaveTextContent(SILENCE)
  expect(screen.getByLabelText('Title')).toHaveValue('Joins')
})

const login = () => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: USER.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: PASSWORD } })
  click('button', 'Log in')
}
const saveNote = () => {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Joins' } })
  fireEvent.change(screen.getByLabelText('Course'), { target: { value: '5' } })
  click('button', 'Save note')
}
const createTag = () => {
  const field = screen.getByPlaceholderText('Find or create a tag')
  fireEvent.change(field, { target: { value: 'Week 1' } })
  fireEvent.keyDown(field, { key: 'Enter' })
}
const confirmAddress = () => click('button', 'Confirm this address')
const logOut = () => click('button', 'Log out')

test.each([
  ['logging in', '/login', 'Log in', login, 'POST /auth/login'],
  ['logging out', '/tags', 'Log out', logOut, 'POST /auth/logout'],
  ['saving a note', '/notes/new', 'Save note', saveNote, 'POST /notes'],
  ['creating a tag for a note', '/notes/new', 'Save note', createTag, 'POST /tags'],
  ['confirming an address', '/confirm-email#text', 'Confirm this address', confirmAddress, 'POST /daily-email/confirm'],
])('%s again removes the old error', async (_, address, button, attempt, request) => {
  if (address === '/login') answers({ 'GET /auth/me': NOT_LOGGED_IN })
  openApp(address)
  await screen.findByRole('button', { name: button })
  attempt()
  expect(await screen.findByRole('alert')).toBeInTheDocument()

  // The next attempt never gets an answer.
  answers({ [request]: new Promise(() => {}) })
  attempt()
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})

test('the switch of the daily email says what happened', async () => {
  answers({
    'GET /daily-email': [200, { on: true, confirmed: true }],
    'PUT /daily-email': [200, { on: false, confirmed: true }],
  })
  openApp('/daily-email')
  const button = await screen.findByRole('switch')
  fireEvent.click(button)
  expect(await screen.findByText('Daily email turned off')).toBeInTheDocument()

  answers({ 'PUT /daily-email': [200, { on: true, confirmed: true }] })
  await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled', 'true'))
  fireEvent.click(button)
  expect(await screen.findByText('Daily email turned on')).toBeInTheDocument()
})
