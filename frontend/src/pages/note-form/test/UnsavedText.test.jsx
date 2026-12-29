import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  COURSES,
  loginPage,
  logOut,
  note,
  notesPage,
  openApp,
  requests,
  resetApi,
  submitForm,
  TAGS,
  USER,
} from '../../../test/fakeApi'

const NOTE = { ...note(1, { title: 'Joins' }), body: 'An inner join', tags: [] }
const SECOND = { id: 'another-id', email: 'second@example.com' }
const field = (name) => screen.getByLabelText(name, { selector: 'input, select, textarea' })
const type = (name, value) => fireEvent.change(field(name), { target: { value } })
const message = () => screen.queryByText(/it is not saved yet/)
const discardWindow = () => screen.queryByRole('dialog', { name: 'Throw your changes away?' })

/** Whether the browser asks before it closes or reloads the tab. */
const tabWarns = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /tags': [200, TAGS],
    'GET /notes': [200, { items: [note(1), note(2)], total: 2 }],
    'GET /notes/1': [200, NOTE],
    'GET /notes/2': [200, { ...NOTE, id: 2, title: 'Keys' }],
  })
})

async function openForm(link) {
  fireEvent.click(await screen.findByRole('link', { name: link }))
  await screen.findByLabelText('Title')
}

/** Leaves the form with a link in the sidebar. */
async function leaveForm() {
  click('link', /^All notes/)
  await notesPage()
}

test('a new note is still there after leaving the form, with everything that was chosen', async () => {
  openApp('/')
  await openForm('Add note')
  expect(message()).not.toBeInTheDocument()
  type('Title', 'Half a note')
  type('Course', '9')
  type('Text', 'first\n\n  second ')
  type('Status', 'in_progress')
  click('button', 'Exam')
  type('Tags (optional)', 'Week')
  expect(message()).not.toBeInTheDocument()
  await leaveForm()

  // From another course, the note keeps its own.
  click('link', /^Networks/)
  await screen.findByRole('heading', { name: 'Networks' })
  fireEvent.click((await screen.findAllByRole('link', { name: 'Add note' }))[0])
  expect(await screen.findByLabelText('Title')).toHaveValue('Half a note')
  expect(message()).toBeInTheDocument()
  expect(field('Course')).toHaveDisplayValue('Software Architecture')
  expect(field('Text')).toHaveValue('first\n\n  second ')
  expect(field('Status')).toHaveDisplayValue('In progress')
  expect(screen.getByRole('button', { name: 'Exam' })).toHaveAttribute('aria-pressed', 'true')
  expect(field('Tags (optional)')).toHaveValue('Week')
})

test('a new note keeps the course it was opened from', async () => {
  openApp('/courses/12')
  fireEvent.click((await screen.findAllByRole('link', { name: 'Add note' }))[0])
  await screen.findByLabelText('Title')
  type('Title', 'Half a note')
  await leaveForm()

  await openForm('Add note')
  expect(field('Course')).toHaveDisplayValue('Networks')
})

test('a new note without a course gets the one it is opened from next', async () => {
  openApp('/')
  await openForm('Add note')
  type('Title', 'Half a note')
  await leaveForm()
  click('link', /^Networks/)
  await screen.findByRole('heading', { name: 'Networks' })
  fireEvent.click((await screen.findAllByRole('link', { name: 'Add note' }))[0])

  expect(await screen.findByLabelText('Title')).toHaveValue('Half a note')
  expect(field('Course')).toHaveDisplayValue('Networks')
})

test('every note has its own text, and only the changes are kept', async () => {
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  await leaveForm()

  await openForm('Edit Note 2')
  expect(field('Title')).toHaveValue('Keys')
  expect(message()).not.toBeInTheDocument()
  await leaveForm()
  await openForm('Add note')
  expect(field('Title')).toHaveValue('')
  await leaveForm()

  // Another tab changed the text meanwhile.
  answers({ 'GET /notes/1': [200, { ...NOTE, body: 'New text' }], 'PATCH /notes/1': [200, NOTE] })
  await openForm('Edit Note 1')
  expect(field('Title')).toHaveValue('My joins')
  expect(field('Text')).toHaveValue('New text')
  click('button', 'Save note')
  await screen.findByText('Note saved')
  expect(requests('PATCH /notes/1').map(({ body }) => JSON.parse(body))).toEqual([
    { title: 'My joins' },
  ])
})

test('saved text is not offered again', async () => {
  answers({ 'POST /notes': [201, NOTE] })
  openApp('/')
  await openForm('Add note')
  type('Title', 'Joins')
  type('Course', '5')
  click('button', 'Save note')
  await screen.findByText('Note saved')
  expect(tabWarns()).toBe(false)

  await openForm('Add note')
  expect(field('Title')).toHaveValue('')
  expect(message()).not.toBeInTheDocument()
})

test('Cancel asks before it throws changes away', async () => {
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  click('button', 'Cancel')
  expect(discardWindow()).toBeInTheDocument()
  click('button', 'Keep writing')
  await waitFor(() => expect(discardWindow()).not.toBeInTheDocument())
  expect(field('Title')).toHaveValue('My joins')

  click('button', 'Cancel')
  fireEvent.click(within(discardWindow()).getByRole('button', { name: 'Throw away' }))
  await notesPage()
  expect(tabWarns()).toBe(false)
  await openForm('Edit Note 1')
  expect(field('Title')).toHaveValue('Joins')
  expect(requests('PATCH /notes/1')).toHaveLength(0)
})

test('Cancel does not ask when nothing is unsaved', async () => {
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  type('Title', 'Joins')
  click('button', 'Cancel')
  expect(discardWindow()).not.toBeInTheDocument()
  await notesPage()

  // A chosen course is not worth a question, but a typed tag is.
  await openForm('Add note')
  type('Course', '9')
  expect(tabWarns()).toBe(false)
  type('Tags (optional)', 'Week')
  expect(tabWarns()).toBe(true)
  click('button', 'Cancel')
  expect(discardWindow()).toBeInTheDocument()
})

test('closing the tab warns on every page, while there is unsaved text', async () => {
  openApp('/')
  await openForm('Edit Note 1')
  expect(tabWarns()).toBe(false)
  type('Text', 'More')
  expect(tabWarns()).toBe(true)
  await leaveForm()
  expect(tabWarns()).toBe(true)

  await openForm('Edit Note 1')
  type('Text', NOTE.body)
  expect(message()).not.toBeInTheDocument()
  expect(tabWarns()).toBe(false)
})

/** The API ends the login, and the next request notices it. */
async function expireLogin() {
  answers({ 'GET /auth/me': [401, {}], 'PATCH /notes/1': [401, {}] })
  click('button', 'Save note')
  await loginPage()
}

test('after an expired login, the text is still there', async () => {
  openApp('/')
  await openForm('Edit Note 1')
  type('Text', 'A long answer')
  await expireLogin()
  expect(tabWarns()).toBe(true)

  answers({ 'POST /auth/login': [200, USER] })
  submitForm('Log in')
  expect(await screen.findByLabelText('Title')).toHaveValue('Joins')
  expect(field('Text')).toHaveValue('A long answer')
  expect(message()).toBeInTheDocument()
})

test('another student never sees the text, not even after the first one is back', async () => {
  openApp('/')
  await openForm('Add note')
  type('Title', 'My secret')
  answers({ 'GET /auth/me': [401, {}], 'POST /notes': [401, {}] })
  type('Course', '5')
  click('button', 'Save note')
  await loginPage()

  answers({ 'POST /auth/login': [200, SECOND], 'POST /auth/logout': [204, null] })
  submitForm('Log in')
  await notesPage()
  expect(tabWarns()).toBe(false)
  await openForm('Add note')
  expect(field('Title')).toHaveValue('')

  await leaveForm()
  logOut()
  await loginPage()
  answers({ 'POST /auth/login': [200, USER] })
  submitForm('Log in')
  await openForm('Add note')
  expect(field('Title')).toHaveValue('')
})

test('a student who logs in through another tab does not see the text', async () => {
  openApp('/')
  await openForm('Add note')
  type('Title', 'My secret')
  answers({ 'GET /auth/me': [200, SECOND] })
  fireEvent.focus(window)

  await screen.findByText(SECOND.email)
  expect(await screen.findByLabelText('Title')).toHaveValue('')
  expect(tabWarns()).toBe(false)
})

test('a late answer for one student does not remove the text of the next one', async () => {
  let answerLate
  answers({ 'POST /notes': new Promise((resolve) => (answerLate = resolve)) })
  openApp('/')
  await openForm('Add note')
  type('Title', 'Joins')
  type('Course', '5')
  click('button', 'Save note')
  answers({ 'GET /auth/me': [200, SECOND] })
  fireEvent.focus(window)
  await screen.findByText(SECOND.email)

  await screen.findByLabelText('Title')
  type('Title', 'Mine')
  await act(async () => answerLate([201, NOTE]))
  expect(tabWarns()).toBe(true)
})

test('Log out removes the text, but not when it fails', async () => {
  openApp('/')
  await openForm('Add note')
  type('Title', 'Joins')
  await leaveForm()
  logOut()
  await screen.findByRole('alert')
  expect(tabWarns()).toBe(true)

  answers({ 'POST /auth/logout': [204, null] })
  logOut()
  await loginPage()
  expect(tabWarns()).toBe(false)
  answers({ 'POST /auth/login': [200, USER] })
  submitForm('Log in')
  await openForm('Add note')
  expect(field('Title')).toHaveValue('')
})

test.each([
  ['is saved', [200, NOTE], false],
  ['is not saved', [500, {}], true],
])('a student who left while the note %s stays on the new page', async (_, answer, kept) => {
  let answerLate
  answers({ 'PATCH /notes/1': new Promise((resolve) => (answerLate = resolve)) })
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  click('button', 'Save note')
  click('link', /^Networks/)
  await screen.findByRole('heading', { name: 'Networks' })
  await act(async () => answerLate(answer))

  expect(window.location.pathname).toBe('/courses/12')
  expect(tabWarns()).toBe(kept)
})

test.each([
  ['is saved', [201, NOTE], ''],
  ['is not saved', [500, {}], 'Joins'],
])('opening the form again waits until the note %s', async (_, answer, title) => {
  let answerLate
  answers({ 'POST /notes': new Promise((resolve) => (answerLate = resolve)) })
  openApp('/')
  await openForm('Add note')
  type('Title', 'Joins')
  type('Course', '5')
  click('button', 'Save note')
  await leaveForm()
  click('link', 'Add note')
  expect(await screen.findByText('Saving the note…')).toBeInTheDocument()
  expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()

  await act(async () => answerLate(answer))
  expect(await screen.findByLabelText('Title')).toHaveValue(title)
  expect(tabWarns()).toBe(title !== '')
  expect(window.location.pathname).toBe('/notes/new')
})

test('nothing can be changed or cancelled while the note is being saved', async () => {
  let answerLate
  answers({ 'PATCH /notes/1': new Promise((resolve) => (answerLate = resolve)) })
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  click('button', 'Save note')
  type('Text', 'Too late')
  type('Tags (optional)', 'Week')
  click('button', 'Exam')
  click('button', 'Cancel')
  click('button', 'Delete note')

  expect(field('Text')).toHaveValue(NOTE.body)
  expect(field('Tags (optional)')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Exam' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await act(async () => answerLate([500, {}]))
  type('Text', 'Now it works')
  expect(field('Text')).toHaveValue('Now it works')
})

test('the text of a deleted note is gone', async () => {
  answers({ 'DELETE /notes/1': [204, null] })
  openApp('/')
  await openForm('Edit Note 1')
  type('Title', 'My joins')
  click('button', 'Delete note')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete note' }))
  await screen.findByText('Note deleted')
  expect(tabWarns()).toBe(false)

  // Also when another tab deleted it.
  await openForm('Edit Note 2')
  type('Title', 'My keys')
  await leaveForm()
  expect(tabWarns()).toBe(true)
  answers({ 'GET /notes/2': [404, {}] })
  click('link', 'Edit Note 2')
  await screen.findByRole('heading', { name: 'Note not found' })
  expect(tabWarns()).toBe(false)
})
