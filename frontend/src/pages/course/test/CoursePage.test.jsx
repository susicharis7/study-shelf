import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  COURSES,
  notesPage,
  openApp,
  requests,
  resetApi,
  saveName,
  USER,
} from '../../../test/fakeApi'

const title = (name) => screen.findByRole('heading', { level: 1, name })
const windows = () => screen.queryAllByRole('dialog')
const books = () =>
  within(screen.getByRole('region', { name: 'Courses' }))
    .queryAllByRole('link')
    .map((book) => book.querySelector('[title]').title)
const colors = () =>
  within(screen.getByRole('region', { name: 'Courses' }))
    .queryAllByRole('link')
    .map((book) => book.className.match(/bg-(red|blue|green)/)?.[1])
const bodyOf = (name) => JSON.parse(requests(name)[0].body)

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER], 'GET /courses': [200, COURSES] })
})

test('shows the name of the course', async () => {
  openApp('/courses/12')

  expect(await title('Networks')).toBeInTheDocument()
})

test.each(['99', 'abc', '05'])('the unknown course %s shows a way back', async (id) => {
  openApp(`/courses/${id}`)
  expect(await screen.findByText("This course doesn't exist")).toBeInTheDocument()

  fireEvent.click(screen.getByRole('main').querySelector('a'))

  expect(await notesPage()).toBeInTheDocument()
})

test('without an answer, the page shows an error and not a missing course', async () => {
  answers({ 'GET /courses': undefined })
  openApp('/courses/5')

  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(screen.queryByText("This course doesn't exist")).not.toBeInTheDocument()

  answers({ 'GET /courses': [200, COURSES] })
  click('button', 'Try again')
  expect(await title('Databases')).toBeInTheDocument()
})

test('a new course opens and takes its place in the pile', async () => {
  const created = { id: 20, name: 'Calculus', note_count: 0 }
  // The list never answers again, so only the answer about the course can show it.
  openApp('/courses/5')
  await title('Databases')
  answers({ 'POST /courses': [201, created], 'GET /courses': new Promise(() => {}) })
  click('button', 'Add course')
  saveName('Calculus')

  expect(await title('Calculus')).toBeInTheDocument()
  expect(window.location.pathname).toBe('/courses/20')
  expect(bodyOf('POST /courses')).toEqual({ name: 'Calculus' })
  expect(books().slice(0, 3)).toEqual(['AI-Driven Software Engineering', 'Calculus', 'Databases'])
  expect(colors()).toEqual(['blue', 'blue', 'red', 'red', 'green'])
  await waitFor(() => expect(windows()).toHaveLength(0))
})

test('an empty shelf offers to add the first course', async () => {
  answers({
    'GET /courses': [200, []],
    'POST /courses': [201, { id: 1, name: 'Databases', note_count: 0 }],
  })
  openApp('/')
  await screen.findByText('Your shelf is empty')
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Add course' }))
  answers({ 'GET /courses': new Promise(() => {}) })
  saveName('Databases')

  expect(await title('Databases')).toBeInTheDocument()
  await waitFor(() => expect(windows()).toHaveLength(0))
})

test('a name that is already used keeps the window open', async () => {
  answers({ 'POST /courses': [409, { detail: 'You already have a course with this name' }] })
  openApp('/courses/5')
  await title('Databases')
  click('button', 'Add course')
  saveName('NETWORKS')

  expect(await screen.findByText('You already have a course with this name')).toBeInTheDocument()
  expect(screen.getByLabelText('Name')).toHaveValue('NETWORKS')
  expect(window.location.pathname).toBe('/courses/5')
})

test('renaming changes the page and the pile', async () => {
  openApp('/courses/5')
  await title('Databases')
  answers({
    'PATCH /courses/5': [200, { id: 5, name: 'SQL', note_count: 3 }],
    'GET /courses': new Promise(() => {}),
  })
  click('button', 'Rename course')
  saveName('SQL')

  expect(await title('SQL')).toBeInTheDocument()
  expect(bodyOf('PATCH /courses/5')).toEqual({ name: 'SQL' })
  expect(books()).toEqual([
    'AI-Driven Software Engineering',
    'Networks',
    'Software Architecture',
    'SQL',
  ])
  expect(colors()).toEqual(['blue', 'red', 'green', 'red'])
  await waitFor(() => expect(windows()).toHaveLength(0))
})

test('after a change, the lists are loaded again', async () => {
  openApp('/courses/5')
  await title('Databases')
  answers({
    'PATCH /courses/5': [200, { id: 5, name: 'SQL', note_count: 3 }],
    'GET /courses': [200, [{ id: 5, name: 'SQL', note_count: 3 }]],
  })
  click('button', 'Rename course')
  saveName('SQL')

  await waitFor(() => expect(books()).toEqual(['SQL']))
})

test.each([
  ['5', 'Databases', 'Its 3 notes are deleted too.', 'Delete course and 3 notes'],
  ['9', 'Software Architecture', 'Its note is deleted too.', 'Delete course and 1 note'],
  ['12', 'Networks', 'It has no notes.', 'Delete course'],
])('deleting course %s says what happens to its notes', async (id, name, text, button) => {
  openApp(`/courses/${id}`)
  await title(name)
  click('button', 'Delete course')
  const window_ = within(screen.getByRole('dialog', { name: `Delete “${name}”?` }))
  expect(screen.getByRole('dialog')).toHaveTextContent(text)
  fireEvent.click(window_.getByRole('button', { name: 'Cancel' }))
  expect(requests(`DELETE /courses/${id}`)).toHaveLength(0)
  expect(await title(name)).toBeInTheDocument()

  click('button', 'Delete course')
  // Already deleted in another tab is as good as deleted now.
  answers({ [`DELETE /courses/${id}`]: id === '5' ? [404, {}] : [204, null] })
  answers({ 'GET /courses': new Promise(() => {}) })
  const pagesBefore = window.history.length
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: button }))

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')
  expect(books()).toHaveLength(3)
  expect(books()).not.toContain(name)
  // The Back button must not lead to the deleted course.
  expect(window.history.length).toBe(pagesBefore)
  // The colors take turns again, as if the deleted course had never been there.
  expect(new Set(colors()).size).toBe(3)
  await waitFor(() => expect(windows()).toHaveLength(0))
})

test('a course that could not be deleted stays', async () => {
  openApp('/courses/5')
  await title('Databases')
  click('button', 'Delete course')
  click('button', 'Delete course and 3 notes')

  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(books()).toContain('Databases')
  expect(window.location.pathname).toBe('/courses/5')

  // Later deleted in another tab: the page still says so.
  answers({ 'GET /courses': [200, COURSES.slice(2)] })
  fireEvent.focus(window)
  expect(await screen.findByText("This course doesn't exist")).toBeInTheDocument()
})

test('a new course that a reload already brought is shown once', async () => {
  let answerLate
  const created = { id: 20, name: 'Calculus', note_count: 0 }
  openApp('/courses/5')
  await title('Databases')
  answers({ 'POST /courses': new Promise((resolve) => (answerLate = resolve)) })
  click('button', 'Add course')
  saveName('Calculus')
  answers({ 'GET /courses': [200, [created, ...COURSES]] })
  fireEvent.focus(window)
  await waitFor(() => expect(books()).toHaveLength(5))

  answers({ 'GET /courses': new Promise(() => {}) })
  await act(async () => answerLate([201, created]))

  expect(await title('Calculus')).toBeInTheDocument()
  expect(books()).toHaveLength(5)
})

test('a course name has at most 100 characters', async () => {
  openApp('/courses/5')
  await title('Databases')
  click('button', 'Rename course')
  saveName('n'.repeat(101))

  expect(screen.getByText('Use at most 100 characters. This name has 101.')).toBeInTheDocument()
})

test('an open window does not stay when the Back button opens another course', async () => {
  openApp('/courses/5')
  fireEvent.click(await screen.findByRole('link', { name: /Networks/ }))
  await title('Networks')
  click('button', 'Rename course')

  act(() => window.history.back())

  expect(await title('Databases')).toBeInTheDocument()
  expect(windows()).toHaveLength(0)
})

test('a course deleted in another tab closes the window and says so', async () => {
  openApp('/courses/5')
  await title('Databases')
  answers({ 'PATCH /courses/5': [404, {}], 'GET /courses': [200, COURSES.slice(2)] })
  click('button', 'Rename course')
  saveName('SQL')

  expect(await screen.findByText("This course doesn't exist")).toBeInTheDocument()
  expect(windows()).toHaveLength(0)
})

test('another user in the same tab sees neither the window nor the new course', async () => {
  let answerLate
  openApp('/courses/5')
  await title('Databases')
  answers({ 'POST /courses': new Promise((resolve) => (answerLate = resolve)) })
  click('button', 'Add course')
  saveName('Private plans')

  answers({
    'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }],
    'GET /courses': [200, []],
  })
  fireEvent.focus(window)
  await screen.findByText('second@example.com')
  await act(async () => answerLate([201, { id: 20, name: 'Private plans', note_count: 0 }]))

  expect(windows()).toHaveLength(0)
  expect(books()).toEqual([])
  expect(screen.queryByText('Private plans')).not.toBeInTheDocument()
  expect(window.location.pathname).toBe('/courses/5')
})
