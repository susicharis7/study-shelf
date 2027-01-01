import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useLogin } from '../../../stores/login'
import { clearErrors, showError, showSuccess, useMessages } from '../../../stores/messages'
import {
  answers,
  click,
  COURSES,
  note,
  openApp,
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

test('an error that is still there when the window closes stays on the page', async () => {
  openApp('/tags')
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Exam' }))
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))
  await inWindow().findByRole('alert')
  fireEvent.click(inWindow().getByRole('button', { name: 'Cancel' }))

  expect(screen.getByRole('alert')).toHaveTextContent(SILENCE)
  const close = screen.getByRole('button', { name: 'Close message' })
  close.focus()
  fireEvent.click(close)
  expect(screen.getByRole('main')).toHaveFocus()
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
