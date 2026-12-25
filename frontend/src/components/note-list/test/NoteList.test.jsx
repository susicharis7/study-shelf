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
  USER,
} from '../../../test/fakeApi'

const page = () => within(screen.getByRole('main'))
const titles = () =>
  page()
    .queryAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent)
const notes = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, index) => note(from + index))
const list = (items, total = items.length) => [200, { items, total }]
const titlesOf = (items) => items.map(({ title }) => title)

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER], 'GET /courses': [200, COURSES] })
})

test('All notes shows the notes of every course, in the order of the API', async () => {
  answers({ 'GET /notes': list([note(2, { course_id: 9 }), note(7), note(1)]) })
  openApp('/')

  await waitFor(() => expect(titles()).toEqual(['Note 2', 'Note 7', 'Note 1']))
  expect(page().getByText('3 notes')).toBeInTheDocument()
  expect(page().getByText('Software Architecture')).toHaveClass('bg-green')
  expect(page().getAllByText('Databases')[0]).toHaveClass('bg-red')
  expect(page().queryByRole('button', { name: /Load/ })).not.toBeInTheDocument()
})

test('a course page shows only its own notes, also after opening another course', async () => {
  answers({
    'GET /notes?course_id=5': list([note(1)]),
    'GET /notes?course_id=12': new Promise(() => {}),
  })
  openApp('/courses/5')
  await waitFor(() => expect(titles()).toEqual(['Note 1']))
  expect(page().getByText('1 note')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: /Networks/ }))

  expect(await page().findByText('Loading notes…')).toBeInTheDocument()
  expect(titles()).toEqual([])
})

test('says when there are no notes yet', async () => {
  openApp('/courses/12')

  expect(await screen.findByText('No notes yet')).toBeInTheDocument()
})

test('shows an error and can try again', async () => {
  answers({ 'GET /notes': [500, {}] })
  openApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /notes': list([note(1)]) })
  click('button', 'Try again')
  expect(screen.getByText('Loading notes…')).toBeInTheDocument()
  await waitFor(() => expect(titles()).toEqual(['Note 1']))
})

test('Load more adds the next notes, and the keyboard continues there', async () => {
  answers({
    'GET /notes': list(notes(1, 24), 30),
    'GET /notes?offset=24': list(notes(25, 30), 30),
  })
  openApp('/')
  expect(await screen.findByText('24 of 30 notes')).toBeInTheDocument()

  click('button', 'Load more')
  click('button', 'Loading…')

  await waitFor(() => expect(titles()).toEqual(titlesOf(notes(1, 30))))
  expect(requests('GET /notes?offset=24')).toHaveLength(1)
  expect(screen.queryByRole('button', { name: /Load/ })).not.toBeInTheDocument()
  await waitFor(() => expect(screen.getByText('Note 25').closest('li')).toHaveFocus())
})

test('Load more in a course asks only for its notes', async () => {
  answers({
    'GET /notes?course_id=5': list(notes(1, 24), 25),
    'GET /notes?course_id=5&offset=24': list([note(25)], 25),
  })
  openApp('/courses/5')
  await screen.findByText('24 of 25 notes')
  click('button', 'Load more')

  await waitFor(() => expect(titles()).toHaveLength(25))
})

test('when Load more fails, the notes stay and it can be tried again', async () => {
  answers({ 'GET /notes': list(notes(1, 24), 30), 'GET /notes?offset=24': [500, {}] })
  openApp('/')
  await screen.findByText('24 of 30 notes')
  click('button', 'Load more')

  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(titles()).toHaveLength(24)

  answers({ 'GET /notes?offset=24': list(notes(25, 30), 30) })
  click('button', 'Load more')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  await waitFor(() => expect(titles()).toHaveLength(30))
})

test('a note that moved into the next part is shown once, and Load more ends', async () => {
  answers({
    'GET /notes': list(notes(1, 24), 26),
    'GET /notes?offset=24': list([note(24), note(25)], 26),
    'GET /notes?offset=25': list([note(25)], 26),
  })
  openApp('/')
  await screen.findByText('24 of 26 notes')
  click('button', 'Load more')
  expect(await screen.findByText('25 of 26 notes')).toBeInTheDocument()
  expect(titles()).toEqual(titlesOf(notes(1, 25)))

  screen.getByRole('button', { name: 'Load more' }).focus()
  click('button', 'Load more')

  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /Load/ })).not.toBeInTheDocument(),
  )
  expect(titles()).toHaveLength(25)
  await waitFor(() => expect(screen.getByText('Note 25').closest('li')).toHaveFocus())
})

test('when notes were deleted meanwhile, Load more starts the list again', async () => {
  answers({ 'GET /notes': list(notes(1, 24), 30) })
  openApp('/')
  await screen.findByText('24 of 30 notes')
  // Notes 1 and 2 are gone, so the next part would skip notes 25 and 26.
  answers({ 'GET /notes': list(notes(3, 26), 28), 'GET /notes?offset=24': list(notes(27, 30), 28) })
  click('button', 'Load more')

  expect(await screen.findByText('24 of 28 notes')).toBeInTheDocument()
  expect(titles()).toEqual(titlesOf(notes(3, 26)))
  click('button', 'Load more')
  await waitFor(() => expect(titles()).toEqual(titlesOf(notes(3, 30))))
})

test('the notes of one student are never shown to the next one', async () => {
  let answerLate
  answers({ 'GET /notes': new Promise((resolve) => (answerLate = resolve)) })
  openApp('/')
  await screen.findByText('Loading notes…')

  answers({
    'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }],
    'GET /notes': list([]),
  })
  fireEvent.focus(window)
  await screen.findByText('No notes yet')
  await act(async () => answerLate(list([note(1, { title: 'Private plans' })])))

  expect(screen.queryByText('Private plans')).not.toBeInTheDocument()
})
