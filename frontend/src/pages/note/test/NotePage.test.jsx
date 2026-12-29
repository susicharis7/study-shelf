import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  COURSES,
  note,
  openApp,
  requests,
  resetApi,
  TAGS,
  USER,
} from '../../../test/fakeApi'

const BODY = ' first\n\n  <b>second</b> '
const NOTE = {
  ...note(1, { title: 'Joins', review_due_date: '2031-05-04', tags: [{ id: 3, name: 'Exam' }] }),
  body: BODY,
}
const title = (name = 'Joins') => screen.findByRole('heading', { name, level: 1 })

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /tags': [200, TAGS],
    'GET /notes/1': [200, NOTE],
  })
})

/** Opens a note like the link of a source does. */
function openFromAsk() {
  openApp('/notes/1')
  act(() => {
    window.history.replaceState({ usr: { fromAsk: true }, key: 'x', idx: 0 }, '', '/notes/1')
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
  })
}

test('shows the whole note exactly as it was written', async () => {
  openApp('/notes/1')
  await title()

  const page = within(screen.getByRole('article'))
  const text = page.getByText(/first/)
  expect(text.textContent).toBe(BODY)
  expect(text).toHaveClass('whitespace-pre-wrap')
  expect(text.querySelector('b')).toBeNull()
  expect(await page.findByText('Databases')).toBeInTheDocument()
  expect(page.getByText('To study')).toBeInTheDocument()
  expect(page.getByText('4 May 2031')).toBeInTheDocument()
  expect(page.getByText('Exam')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument()
  // Only a student who came from an answer sees the way back to it.
  expect(screen.queryByRole('link', { name: 'Back to Ask' })).not.toBeInTheDocument()
})

test('says when the note has no text', async () => {
  answers({ 'GET /notes/1': [200, { ...NOTE, body: '' }] })
  openApp('/notes/1')

  expect(await screen.findByText('This note has no text.')).toBeInTheDocument()
})

test.each([
  ['/notes/1', [404, {}]],
  ['/notes/99999999999', [422, {}]],
  ['/notes/abc', [200, NOTE]],
  ['/notes/..%2Fcourses', [200, NOTE]],
])('the address %s of a note that does not exist says so', async (path, answer) => {
  answers({ [`GET ${path}`]: answer })
  openApp(path)

  expect(await screen.findByText("This note doesn't exist anymore")).toBeInTheDocument()
  expect(await title('Note not found')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
})

test('when the note can not be loaded, it can be tried again', async () => {
  answers({ 'GET /notes/1': [500, {}] })
  openApp('/notes/1')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /notes/1': [200, NOTE] })
  screen.getByRole('button', { name: 'Try again' }).focus()
  click('button', 'Try again')
  expect(screen.getByText('Loading the note…')).toBeInTheDocument()
  expect(screen.getByRole('main')).toHaveFocus()
  expect(await title()).toBeInTheDocument()
})

test('after editing, the new text and the way back to Ask are there', async () => {
  openFromAsk()
  expect(await screen.findByRole('link', { name: 'Back to Ask' })).toHaveAttribute('href', '/ask')
  await title()
  click('link', 'Edit')
  fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Outer joins' } })

  const changed = { ...NOTE, title: 'Outer joins' }
  answers({ 'PATCH /notes/1': [200, changed], 'GET /notes/1': [200, changed] })
  click('button', 'Save note')

  expect(await title('Outer joins')).toBeInTheDocument()
  expect(screen.getByText('Note saved')).toBeInTheDocument()
  expect(window.location.pathname).toBe('/notes/1')
  expect(screen.getByRole('link', { name: 'Back to Ask' })).toBeInTheDocument()
})

test.each([
  ['All notes', () => openApp('/notes/1'), '/'],
  ['All notes, also from an address with a slash', () => openApp('/notes/1/'), '/'],
  ['Ask', openFromAsk, '/ask'],
])('after deleting the note, its page is not opened again: %s', async (_, open, path) => {
  open()
  await title()
  const opened = requests('GET /notes/1').length
  click('link', 'Edit')
  await screen.findByLabelText('Title')
  answers({ 'DELETE /notes/1': [204, null], 'GET /notes/1': [404, {}] })
  click('button', 'Delete note')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete note' }))

  expect(await screen.findByText('Note deleted')).toBeInTheDocument()
  await waitFor(() => expect(window.location.pathname).toBe(path))
  // Once more by the form, and not again after that
  expect(requests('GET /notes/1')).toHaveLength(opened + 1)
})
