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

const list = (...items) => [200, { items, total: items.length }]
const row = (name) => within(screen.getByRole('group', { name }))
const names = (name) =>
  row(name)
    .getAllByRole('button')
    .map((button) => button.textContent)
const chosen = () =>
  screen.queryAllByRole('button', { pressed: true }).map((button) => button.textContent)
const titles = () =>
  screen
    .queryAllByRole('heading', { level: 2, name: /^Note/ })
    .map((heading) => heading.textContent)
const address = () => window.location.pathname + window.location.search
const manyTags = (number) =>
  Array.from({ length: number }, (_, index) => ({
    id: index + 1,
    name: `Tag ${String(index + 1).padStart(2, '0')}`,
    note_count: 1,
  }))
const NEVER = new Promise(() => {})

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /tags': [200, TAGS],
    'GET /notes': list(note(1), note(2), note(3)),
  })
})

async function openNotes(path = '/') {
  openApp(path)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/\d notes?$/))
}

test('a status, two tags and a course together ask only for the notes that match all', async () => {
  answers({
    'GET /notes?course_id=5': list(note(1), note(2)),
    'GET /notes?course_id=5&status=done&tag_id=3&tag_id=7': list(note(2)),
  })
  await openNotes('/courses/5')
  expect(names('Status')).toEqual(['All', 'To study', 'In progress', 'Done'])
  expect(names('Tags')).toEqual(['Exam', 'Practice', 'Reading'])
  expect(chosen()).toEqual(['All'])

  click('button', 'Done')
  click('button', 'Practice')
  click('button', 'Exam')

  await waitFor(() => expect(titles()).toEqual(['Note 2']))
  expect(address()).toBe('/courses/5?status=done&tag=7&tag=3')
  expect(chosen()).toEqual(['Done', 'Exam', 'Practice'])
  expect(screen.getByRole('status')).toHaveTextContent('1 note')
})

test('clicks that follow each other at once all count', async () => {
  await openNotes()
  const buttons = ['Done', 'Exam', 'Practice', 'Reading', 'Reading'].map((name) =>
    screen.getByRole('button', { name }),
  )
  // Not in `act`, which would finish everything after each click. Between two real clicks, a
  // browser only finishes what React wants to have done at once.
  globalThis.IS_REACT_ACT_ENVIRONMENT = false
  for (const button of buttons) {
    button.click()
    await Promise.resolve()
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true

  await waitFor(() => expect(chosen()).toEqual(['Done', 'Exam', 'Practice']))
  expect(address()).toBe('/?status=done&tag=3&tag=7')
})

test('the filters in the address are used after a reload, and each can be removed', async () => {
  answers({
    'GET /notes?status=to_study&tag_id=3': list(note(1)),
    'GET /notes?tag_id=3': list(note(1), note(2)),
  })
  await openNotes('/?status=to_study&tag=3')
  expect(titles()).toEqual(['Note 1'])
  expect(chosen()).toEqual(['To study', 'Exam'])

  click('button', 'All')
  await waitFor(() => expect(titles()).toHaveLength(2))
  expect(address()).toBe('/?tag=3')

  click('button', 'Exam')
  await waitFor(() => expect(titles()).toHaveLength(3))
  expect(address()).toBe('/')
})

test('the Back button undoes the last filter, and choosing it again is not a step', async () => {
  answers({ 'GET /notes?status=done': list(note(3)) })
  await openNotes()
  click('button', 'Done')
  await waitFor(() => expect(titles()).toEqual(['Note 3']))
  click('button', 'Done')

  act(() => window.history.back())

  await waitFor(() => expect(titles()).toHaveLength(3))
  expect(chosen()).toEqual(['All'])
})

test.each(['?status=finished&tag=99&tag=abc&tag=-1', '?status=toString&tag=', '?status=&tag=03'])(
  'values that can not be right are ignored: %s',
  async (search) => {
    await openNotes(`/${search}`)

    expect(titles()).toHaveLength(3)
    expect(chosen()).toEqual(['All'])
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  },
)

test('Clear filters removes all of them, and the keyboard continues at the first filter', async () => {
  answers({ 'GET /notes?status=done&tag_id=3': list(note(3)) })
  await openNotes('/?status=done&tag=3')

  click('button', 'Clear filters')

  await waitFor(() => expect(titles()).toHaveLength(3))
  expect(address()).toBe('/')
  await waitFor(() => expect(screen.getByRole('button', { name: 'All' })).toHaveFocus())
  expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
})

test('says when no note matches, and keeps the filters', async () => {
  await openNotes('/?tag=4')
  expect(screen.getByText('No notes match')).toBeInTheDocument()
  expect(chosen()).toEqual(['All', 'Reading'])

  click('button', 'Clear filters')
  await waitFor(() => expect(titles()).toHaveLength(3))
})

test('only the answer to the last filter counts, and the old cards stay until then', async () => {
  let answerDone, answerToStudy
  answers({
    'GET /notes?status=done': new Promise((resolve) => (answerDone = resolve)),
    'GET /notes?status=to_study': new Promise((resolve) => (answerToStudy = resolve)),
  })
  await openNotes()
  click('button', 'Done')
  click('button', 'To study')
  expect(screen.getByRole('status')).toHaveTextContent('Loading notes…')
  expect(titles()).toHaveLength(3)
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()

  await act(async () => answerToStudy(list(note(1))))
  await act(async () => answerDone(list(note(2))))

  expect(titles()).toEqual(['Note 1'])
})

test('Load more keeps the filters, and is gone while other filters load', async () => {
  const part = (items) => [200, { items, total: 25 }]
  answers({
    'GET /notes?status=done&tag_id=3': part(Array.from({ length: 24 }, (_, i) => note(i + 1))),
    'GET /notes?status=done&tag_id=3&offset=24': part([note(25)]),
    'GET /notes?tag_id=3': NEVER,
  })
  await openNotes('/?status=done&tag=3')
  click('button', 'All')
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()

  click('button', 'Done')
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
  await waitFor(() => expect(titles()).toHaveLength(25))
})

test.each([
  ['arrives', [200, { items: [note(25)], total: 25 }]],
  ['fails', [500, {}]],
])('a late Load more that %s does not change the notes of a newer filter', async (_, answer) => {
  let answerLate
  answers({
    'GET /notes': [200, { items: [note(1), note(2)], total: 25 }],
    'GET /notes?offset=2': new Promise((resolve) => (answerLate = resolve)),
    'GET /notes?status=done': list(note(3)),
  })
  await openNotes()
  click('button', 'Load more')
  click('button', 'Done')
  await waitFor(() => expect(titles()).toEqual(['Note 3']))
  await act(async () => answerLate(answer))

  expect(titles()).toEqual(['Note 3'])
  expect(screen.getByRole('status')).toHaveTextContent('1 note')
})

test('when the notes of a filter fail to load, the filters stay and it can be tried again', async () => {
  answers({ 'GET /notes?status=done': [500, {}] })
  await openNotes()
  click('button', 'Done')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(chosen()).toEqual(['Done'])

  answers({ 'GET /notes?status=done': list(note(3)) })
  click('button', 'Try again')
  expect(screen.getByRole('button', { name: 'All' })).toHaveFocus()
  await waitFor(() => expect(titles()).toEqual(['Note 3']))
})

test('another course starts without filters', async () => {
  answers({
    'GET /notes?course_id=5&status=done': list(note(1)),
    'GET /notes?course_id=9': list(note(2), note(3)),
  })
  await openNotes('/courses/5?status=done')

  fireEvent.click(screen.getByRole('link', { name: /Software Architecture/ }))

  await waitFor(() => expect(titles()).toEqual(['Note 2', 'Note 3']))
  expect(address()).toBe('/courses/9')
})

test('without tags or without notes there is nothing to filter', async () => {
  answers({ 'GET /tags': [200, []], 'GET /notes?course_id=12': NEVER })
  await openNotes()
  expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Tags' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: /Networks/ }))
  expect(await screen.findByText('Loading notes…')).toBeInTheDocument()
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('a course without notes shows no filters, also when the address has some', async () => {
  let answer
  answers({ 'GET /notes?course_id=12&status=done': new Promise((resolve) => (answer = resolve)) })
  openApp('/courses/12?status=done')
  await screen.findByText('Loading notes…')
  expect(screen.queryByRole('group')).not.toBeInTheDocument()

  await act(async () => answer(list()))
  expect(await screen.findByText('No notes yet')).toBeInTheDocument()
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('shows 10 tags with the chosen ones among them, and More shows the rest', async () => {
  answers({ 'GET /tags': [200, manyTags(12)] })
  await openNotes('/?tag=12')
  const all = manyTags(12).map(({ name }) => name)
  expect(names('Tags')).toEqual([...all.slice(0, 9), 'Tag 12', 'More'])

  click('button', 'More')
  expect(names('Tags')).toEqual([...all, 'Fewer'])
  click('button', 'Fewer')

  click('button', 'Tag 12')
  expect(names('Tags')).toEqual([...all.slice(0, 10), 'More'])
  expect(screen.getByRole('button', { name: 'All' })).toHaveFocus()
})

test('the keyboard stays on a tag that is still shown, and moves on from one that is not', async () => {
  answers({ 'GET /tags': [200, manyTags(12)] })
  await openNotes('/?tag=10&tag=12')
  const tag10 = () => screen.queryByRole('button', { name: 'Tag 10' })
  click('button', 'More')
  tag10().focus()
  fireEvent.click(tag10())
  expect(tag10()).toHaveFocus()

  fireEvent.click(tag10())
  click('button', 'Fewer')
  tag10().focus()
  fireEvent.click(tag10())
  expect(tag10()).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'All' })).toHaveFocus()
})

test('a chosen tag has another icon, and every filter shows its whole name', async () => {
  await openNotes('/?tag=3')
  const icon = (name) => screen.getByRole('button', { name }).querySelector('svg')

  expect(icon('Exam')).toHaveClass('lucide-x')
  expect(icon('Practice')).toHaveClass('lucide-tag')
  expect(screen.getByRole('button', { name: 'Exam' })).toHaveAttribute('title', 'Exam')
})

test('more than 10 chosen tags are all shown, without others', async () => {
  answers({ 'GET /tags': [200, manyTags(20)] })
  const eleven = manyTags(20).slice(4, 15)
  await openNotes(`/?${eleven.map(({ id }) => `tag=${id}`).join('&')}`)

  expect(names('Tags')).toEqual([...eleven.map(({ name }) => name), 'More'])
})

test('at most 20 tags can be chosen', async () => {
  answers({ 'GET /tags': [200, manyTags(22)] })
  const search = manyTags(19).map(({ id }) => `tag=${id}`)
  await openNotes(`/?${search.join('&')}`)
  expect(screen.queryByText(/at most/)).not.toBeInTheDocument()
  click('button', 'More')
  click('button', 'Tag 20')
  expect(await screen.findByText('You can choose at most 20 tags.')).toBeInTheDocument()

  const before = address()
  click('button', 'Tag 21')
  expect(address()).toBe(before)
  expect(chosen()).toHaveLength(21) // 20 tags and the status
  expect(screen.getByRole('button', { name: 'Tag 21' })).toHaveAttribute('aria-disabled', 'true')
})

test('an address with more than 20 tags uses the first 20', async () => {
  answers({ 'GET /tags': [200, manyTags(22)] })
  const ids = manyTags(22).map(({ id }) => id)
  await openNotes(`/?${ids.map((id) => `tag=${id}`).join('&')}`)

  const first20 = ids.slice(0, 20).map((id) => `tag_id=${id}`)
  expect(requests(`GET /notes?${first20.join('&')}`)).toHaveLength(1)
})

test('coming back to the tab loads the notes again only if a chosen tag was deleted', async () => {
  answers({ 'GET /notes?tag_id=3': list(note(1)) })
  await openNotes('/?tag=3')
  fireEvent.focus(window)
  await waitFor(() => expect(requests('GET /tags')).toHaveLength(2))
  expect(requests('GET /notes?tag_id=3')).toHaveLength(1)

  answers({ 'GET /tags': [200, TAGS.slice(1)] })
  fireEvent.focus(window)

  await waitFor(() => expect(titles()).toHaveLength(3))
  expect(chosen()).toEqual(['All'])
})
