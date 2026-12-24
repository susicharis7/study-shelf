import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { answers, COURSES, notesPage, openApp, resetApi, USER } from '../../../test/fakeApi'

const pile = () => within(screen.getByRole('region', { name: 'Courses' }))
const books = () => pile().queryAllByRole('link')

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER], 'GET /courses': [200, COURSES] })
})

test('shows every course with its number of notes, and the total', async () => {
  openApp('/')
  await waitFor(() => expect(books()).toHaveLength(4))

  expect(books().map((book) => book.textContent)).toEqual([
    'AI-Driven Software Engineering2 notes',
    'Databases3 notes',
    'Networks0 notes',
    'Software Architecture1 note',
  ])
  expect(screen.getByRole('link', { name: /All notes/ })).toHaveTextContent('All notes6 notes')
})

test('the colors take turns in the order the courses were created', async () => {
  openApp('/')
  await waitFor(() => expect(books()).toHaveLength(4))

  const colors = books().map((book) => book.className.match(/bg-(red|blue|green)/)[1])
  // Created in this order: Databases, AI-Driven, Software Architecture, Networks.
  expect(colors).toEqual(['blue', 'red', 'red', 'green'])
})

test('a book opens its course and is marked as open', async () => {
  openApp('/')
  fireEvent.click(await screen.findByRole('link', { name: /Databases/ }))

  expect(await screen.findByRole('heading', { name: 'Databases' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/courses/5')
  expect(screen.getByRole('link', { name: /Databases/ })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: /All notes/ })).not.toHaveAttribute('aria-current')
})

test('says when there are no courses yet', async () => {
  answers({ 'GET /courses': [200, []] })
  openApp('/')

  expect(await screen.findByText('Your shelf is empty')).toBeInTheDocument()
  expect(pile().getByText('No courses yet')).toBeInTheDocument()
})

test('shows that it is loading, then an error, and can try again', async () => {
  let answer
  answers({ 'GET /courses': new Promise((resolve) => (answer = resolve)) })
  openApp('/')
  await notesPage()
  expect(screen.getByText('Loading your shelf…')).toBeInTheDocument()
  expect(pile().getByText('Loading…')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /All notes/ })).toHaveTextContent(/^All notes$/)

  answer([500, 'Internal Server Error'])
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(pile().getByText("Your courses couldn't be loaded.")).toBeInTheDocument()

  answers({ 'GET /courses': [200, COURSES] })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByText('Loading your shelf…')).toBeInTheDocument()
  await waitFor(() => expect(books()).toHaveLength(4))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('coming back to the tab loads the courses again, and keeps them without an answer', async () => {
  openApp('/')
  await waitFor(() => expect(books()).toHaveLength(4))

  answers({ 'GET /courses': [200, COURSES.slice(0, 1)] })
  fireEvent.focus(window)
  await waitFor(() => expect(books()).toHaveLength(1))

  answers({ 'GET /courses': undefined })
  const before = fetch.mock.calls.length
  fireEvent.focus(window)
  await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(before))
  await Promise.all(fetch.mock.results.map(({ value }) => value.catch(() => {})))
  expect(books()).toHaveLength(1)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('an old load that fails does not hide that a newer one is still running', async () => {
  let failOld
  answers({ 'GET /courses': new Promise((resolve) => (failOld = resolve)) })
  openApp('/')
  await notesPage()
  answers({ 'GET /courses': new Promise(() => {}) })
  fireEvent.focus(window)

  await act(async () => failOld([500, {}]))

  expect(screen.getByText('Loading your shelf…')).toBeInTheDocument()
})
