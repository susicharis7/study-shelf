import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import {
  answers,
  click,
  COURSES,
  loginPage,
  note,
  openApp,
  requests,
  resetApi,
  submitForm,
  TAGS,
  USER,
} from '../../../test/fakeApi'

const NOTE = {
  ...note(1, { title: 'Joins', status: 'done', review_due_date: '2026-12-26' }),
  body: 'An inner join\n\n<b>keeps</b> rows',
  tags: [TAGS[0], TAGS[1]].map(({ id, name }) => ({ id, name })),
}
const list = (...items) => [200, { items, total: items.length }]
const address = () => window.location.pathname + window.location.search
const field = (name) => screen.getByLabelText(name, { selector: 'input, select, textarea' })
const type = (name, value) => fireEvent.change(field(name), { target: { value } })
const save = () => click('button', 'Save note')
const sent = (name) => requests(name).map(({ body }) => JSON.parse(body))

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /tags': [200, TAGS],
    'GET /notes': list(note(1)),
    'GET /notes?course_id=5&status=to_study': list(note(1)),
    'GET /notes/1': [200, NOTE],
  })
})

/** Opens the form from a page with a filter, like a student does. */
async function open(link, page = '/courses/5?status=to_study') {
  openApp(page)
  fireEvent.click(await screen.findByRole('link', { name: link }))
  await screen.findByLabelText('Title')
}

test('a new note has the course the student came from, and saving goes back there', async () => {
  answers({ 'POST /notes': [201, NOTE] })
  await open('Add note')
  expect(address()).toBe('/notes/new')
  expect(field('Course')).toHaveDisplayValue('Databases')

  type('Title', '  Joins   in SQL ')
  type('Text', ' first\n\n  second ')
  type('Status', 'in_progress')
  click('button', 'Exam')
  const steps = window.history.length
  save()
  click('button', 'Saving…')

  expect(await screen.findByText('Note saved')).toBeInTheDocument()
  expect(address()).toBe('/courses/5?status=to_study')
  expect(sent('POST /notes')).toEqual([
    {
      title: 'Joins in SQL',
      course_id: 5,
      body: ' first\n\n  second ',
      status: 'in_progress',
      review_due_date: null,
      tag_ids: [3],
    },
  ])
  // The form is not a step for the Back button any more.
  expect(window.history).toHaveLength(steps)
  // The list and the numbers in the sidebar are loaded again.
  await waitFor(() => expect(requests('GET /notes?course_id=5&status=to_study')).toHaveLength(2))
  expect(requests('GET /courses')).toHaveLength(2)
})

test('only the title and the course are required, and the first mistake gets the cursor', async () => {
  await open('Add note', '/')
  expect(field('Course')).toHaveDisplayValue('Choose a course')
  save()

  expect(screen.getByText('Enter a title')).toBeInTheDocument()
  expect(field('Title')).toHaveFocus()
  expect(field('Course')).toHaveAccessibleDescription('Choose a course')

  type('Title', 'Joins')
  expect(screen.queryByText('Enter a title')).not.toBeInTheDocument()
  expect(field('Course')).not.toHaveFocus()
  save()
  expect(field('Course')).toHaveFocus()

  type('Course', '9')
  answers({ 'POST /notes': [201, NOTE] })
  save()
  await screen.findByText('Note saved')
  expect(address()).toBe('/')
  expect(sent('POST /notes')[0]).toMatchObject({ course_id: 9, body: '', status: 'to_study' })
})

test('a text that is too long is not cut off, and shows its length at once', async () => {
  await open('Add note')
  type('Title', '😀'.repeat(201))
  type('Text', '😀'.repeat(50_000))
  expect(field('Text')).toBeValid()
  type('Text', 'x'.repeat(50_123))
  expect(field('Text')).toHaveAccessibleDescription(
    'Use at most 50,000 characters. This text has 50,123.',
  )
  save()

  expect(field('Title')).toHaveAccessibleDescription(
    'Use at most 200 characters. This title has 201.',
  )
  type('Title', 'Joins')
  save()
  expect(field('Text')).toHaveFocus()
  expect(field('Text').value).toHaveLength(50_123)
  expect(requests('POST /notes')).toHaveLength(0)
})

test('a tag that is typed but not chosen is not lost', async () => {
  await open('Add note')
  type('Title', 'Joins')
  type('Tags (optional)', 'Week 1')
  save()

  expect(field('Tags (optional)')).toHaveAccessibleDescription(/Choose or create this tag/)
  expect(field('Tags (optional)')).toHaveFocus()
  expect(requests('POST /notes')).toHaveLength(0)
  type('Tags (optional)', 'Week 2')
  expect(screen.queryByText(/Choose or create this tag/)).not.toBeInTheDocument()
})

test('editing shows the note and sends only what changed', async () => {
  answers({ 'PATCH /notes/1': [200, NOTE] })
  await open('Edit Note 1')
  expect(address()).toBe('/notes/1/edit')
  expect(field('Title')).toHaveValue('Joins')
  expect(field('Course')).toHaveDisplayValue('Databases')
  expect(field('Text')).toHaveValue(NOTE.body)
  expect(field('Status')).toHaveDisplayValue('Done')
  expect(screen.getByRole('button', { name: /^Review by/ })).toHaveTextContent('26 December 2026')

  click('button', 'Exam')
  click('button', /^Review by/)
  click('button', 'Clear')
  save()

  expect(await screen.findByText('Note saved')).toBeInTheDocument()
  expect(sent('PATCH /notes/1')).toEqual([{ review_due_date: null, tag_ids: [7] }])
})

test('without a change nothing is sent, also when a tag was put back', async () => {
  await open('Edit Note 1')
  click('button', 'Exam')
  click('button', 'Exam')
  save()

  await screen.findByRole('heading', { name: 'Databases' })
  expect(address()).toBe('/courses/5?status=to_study')
  expect(requests('PATCH /notes/1')).toHaveLength(0)
  expect(screen.queryByText('Note saved')).not.toBeInTheDocument()
})

test('Edit in the window with the whole note opens the form too', async () => {
  answers({ 'GET /notes': list(note(1, { has_more: true })) })
  openApp('/')
  fireEvent.click(await screen.findByRole('button', { name: 'Expand Note 1' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Edit' }))

  expect(await screen.findByLabelText('Title')).toHaveValue('Joins')
  click('button', 'Cancel')
  expect(await screen.findByRole('heading', { name: 'All notes' })).toBeInTheDocument()
})

test('deleting asks first, then goes back', async () => {
  await open('Edit Note 1')
  click('button', 'Delete note')
  const inWindow = within(screen.getByRole('dialog', { name: 'Delete “Joins”?' }))
  fireEvent.click(inWindow.getByRole('button', { name: 'Cancel' }))
  expect(requests('DELETE /notes/1')).toHaveLength(0)

  answers({ 'DELETE /notes/1': [204, null] })
  click('button', 'Delete note')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete note' }))

  expect(await screen.findByText('Note deleted')).toBeInTheDocument()
  expect(address()).toBe('/courses/5?status=to_study')
})

test.each([
  [[500, {}], "Study Shelf isn't answering. Check your connection and try again."],
  [[404, {}], "This note doesn't exist anymore. It may have been deleted."],
  [refusal('title'), "This title has characters that can't be used"],
  [refusal('course_id'), 'This course was deleted. Choose another one.'],
  [refusal('tag_ids'), 'One of the tags was deleted. Save again to keep the note without it.'],
])('when saving fails, the reason is shown and what was typed stays', async (answer, text) => {
  answers({ 'PATCH /notes/1': answer })
  await open('Edit Note 1')
  type('Title', 'My new title')
  save()

  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(field('Title')).toHaveValue('My new title')
  expect(screen.getByRole('button', { name: 'Save note' })).toBeInTheDocument()
})

function refusal(name) {
  return [422, { detail: [{ type: 'x', loc: ['body', name], msg: 'x' }] }]
}

test('a chosen course or tag that another tab deleted is not sent', async () => {
  answers({ 'PATCH /notes/1': [200, NOTE] })
  await open('Edit Note 1')
  answers({
    'GET /tags': [200, TAGS.slice(1)],
    'GET /courses': [200, COURSES.filter(({ id }) => id !== 5)],
  })
  fireEvent.focus(window)
  await waitFor(() => expect(field('Course')).toHaveDisplayValue('Choose a course'))
  save()
  expect(field('Course')).toHaveFocus()

  type('Course', '9')
  save()
  await waitFor(() => expect(sent('PATCH /notes/1')).toEqual([{ course_id: 9 }]))
})

test.each([
  ['/notes/1/edit', [404, {}]],
  ['/notes/99999999999/edit', [422, {}]],
  ['/notes/abc/edit', [200, NOTE]],
])('the address %s of a note that does not exist says so', async (path, answer) => {
  answers({ [`GET ${path.replace('/edit', '')}`]: answer })
  openApp(path)

  expect(await screen.findByRole('heading', { name: 'Note not found' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
})

test('when the note can not be loaded, it can be tried again', async () => {
  answers({ 'GET /notes/1': [500, {}] })
  openApp('/notes/1/edit')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /notes/1': [200, NOTE] })
  click('button', 'Try again')
  expect(await screen.findByLabelText('Title')).toHaveValue('Joins')
})

test('without courses, a note can not be written yet', async () => {
  answers({ 'GET /courses': [200, []] })
  openApp('/notes/new')

  expect(await screen.findByText('Your shelf is empty')).toBeInTheDocument()
})

test('an empty course offers to add the first note', async () => {
  answers({ 'GET /notes?course_id=12': list() })
  await open('Add note', '/courses/12')

  expect(field('Course')).toHaveDisplayValue('Networks')
})

test('after an expired login, saving still goes back to the page before the form', async () => {
  await open('Add note')
  answers({ 'POST /notes': [401, {}] })
  type('Title', 'Joins')
  save()
  await loginPage()

  answers({ 'POST /auth/login': [200, USER], 'POST /notes': [201, NOTE] })
  submitForm('Log in')
  await screen.findByLabelText('Title')
  expect(field('Course')).toHaveDisplayValue('Databases')
  expect(field('Title')).toHaveValue('Joins')
  save()

  await screen.findByText('Note saved')
  expect(address()).toBe('/courses/5?status=to_study')
})

test('a note that is saved late does not move the next student to another page', async () => {
  let answerLate
  answers({ 'POST /notes': new Promise((resolve) => (answerLate = resolve)) })
  await open('Add note')
  type('Title', 'Joins')
  save()

  answers({ 'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }] })
  fireEvent.focus(window)
  await screen.findByText('second@example.com')
  await act(async () => answerLate([201, NOTE]))

  expect(address()).toBe('/notes/new')
  expect(screen.queryByText('Note saved')).not.toBeInTheDocument()
  expect(field('Title')).toHaveValue('')
})

test('the next student never sees what the last one did', async () => {
  let answerLate
  answers({ 'DELETE /notes/1': new Promise((resolve) => (answerLate = resolve)) })
  await open('Edit Note 1')
  click('button', 'Delete note')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete note' }))
  answers({ 'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }] })
  fireEvent.focus(window)
  await screen.findByText('second@example.com')
  await act(async () => answerLate([204, null]))
  expect(screen.queryByText('Note deleted')).not.toBeInTheDocument()

  // Also not a message that is already on the page.
  answers({ 'POST /notes': [201, NOTE] })
  fireEvent.click(await screen.findByRole('link', { name: /^All notes/ }))
  fireEvent.click(await screen.findByRole('link', { name: 'Add note' }))
  await screen.findByLabelText('Title')
  type('Title', 'Joins')
  type('Course', '5')
  save()
  await screen.findByText('Note saved')
  answers({ 'GET /auth/me': [200, USER] })
  fireEvent.focus(window)
  await screen.findByText(USER.email)
  expect(screen.queryByText('Note saved')).not.toBeInTheDocument()
})

test('"Note saved" disappears after 5 seconds', async () => {
  answers({ 'POST /notes': [201, NOTE] })
  await open('Add note')
  type('Title', 'Joins')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    save()
    await act(async () => vi.advanceTimersByTimeAsync(100))
    expect(screen.getByText('Note saved')).toBeInTheDocument()
    await act(async () => vi.advanceTimersByTimeAsync(5000))
    expect(screen.queryByText('Note saved')).not.toBeInTheDocument()
  } finally {
    vi.useRealTimers()
  }
})
