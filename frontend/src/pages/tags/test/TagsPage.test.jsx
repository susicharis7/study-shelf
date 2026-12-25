import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  COURSES,
  openApp,
  requests,
  resetApi,
  saveName,
  TAGS,
  USER,
} from '../../../test/fakeApi'

const page = () => within(screen.getByRole('main'))
const rows = () =>
  page()
    .queryAllByRole('listitem')
    .map((row) => row.textContent)
const inWindow = () => within(screen.getByRole('dialog'))
const bodyOf = (name) => JSON.parse(requests(name)[0].body)
const NEVER = new Promise(() => {})

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER], 'GET /tags': [200, TAGS] })
})

async function openTags() {
  openApp('/tags')
  await screen.findByText('Exam')
}

test('the sidebar opens the list of tags, each with its number of notes', async () => {
  openApp('/')
  fireEvent.click(await screen.findByRole('link', { name: 'Tags' }))
  await screen.findByText('Exam')

  expect(window.location.pathname).toBe('/tags')
  expect(screen.getByRole('link', { name: 'Tags' })).toHaveAttribute('aria-current', 'page')
  expect(rows()).toEqual(['Exam4 notes', 'Practice1 note', 'Reading0 notes'])
})

test('the number of notes opens the notes with this tag', async () => {
  answers({ 'GET /courses': [200, COURSES] })
  await openTags()
  expect(screen.queryByRole('link', { name: /Reading/ })).not.toBeInTheDocument()

  click('link', '4 notes with Exam')

  await screen.findByRole('heading', { name: 'All notes' })
  expect(window.location.pathname + window.location.search).toBe('/?tag=3')
  expect(await screen.findByRole('button', { name: 'Exam', pressed: true })).toBeInTheDocument()
})

test('without tags, the page says what they are for and offers to add one', async () => {
  answers({ 'GET /tags': [200, []] })
  openApp('/tags')
  await screen.findByText('No tags yet')

  answers({ 'POST /tags': [201, TAGS[0]], 'GET /tags': NEVER })
  click('button', 'Add tag')
  saveName('Exam')

  await waitFor(() => expect(rows()).toEqual(['Exam4 notes']))
  expect(bodyOf('POST /tags')).toEqual({ name: 'Exam' })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('shows an error when the tags can not be loaded, and can try again', async () => {
  answers({ 'GET /tags': undefined })
  openApp('/tags')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /tags': [200, TAGS] })
  click('button', 'Try again')
  await waitFor(() => expect(rows()).toHaveLength(3))
})

test('a new tag takes its place in the list, and a used name does not', async () => {
  await openTags()
  answers({ 'POST /tags': [409, {}] })
  click('button', 'Add tag')
  saveName('EXAM')
  expect(await screen.findByText('You already have a tag with this name')).toBeInTheDocument()
  expect(rows()).toHaveLength(3)

  answers({ 'POST /tags': [201, { id: 9, name: 'Formulas', note_count: 0 }], 'GET /tags': NEVER })
  saveName('Formulas')
  await waitFor(() =>
    expect(rows()).toEqual(['Exam4 notes', 'Formulas0 notes', 'Practice1 note', 'Reading0 notes']),
  )
})

test('a tag name has at most 50 characters', async () => {
  await openTags()
  click('button', 'Add tag')
  saveName('t'.repeat(51))

  expect(screen.getByText('Use at most 50 characters. This name has 51.')).toBeInTheDocument()
  expect(requests('POST /tags')).toHaveLength(0)
})

test('renaming changes the name and its place', async () => {
  await openTags()
  answers({ 'PATCH /tags/3': [200, { ...TAGS[0], name: 'Test' }], 'GET /tags': NEVER })
  click('button', 'Rename Exam')
  expect(screen.getByLabelText('Name')).toHaveValue('Exam')
  saveName('Test')

  await waitFor(() => expect(rows()).toEqual(['Practice1 note', 'Reading0 notes', 'Test4 notes']))
  expect(bodyOf('PATCH /tags/3')).toEqual({ name: 'Test' })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('renaming a tag that was deleted in another tab says so', async () => {
  await openTags()
  answers({ 'PATCH /tags/3': [404, {}], 'GET /tags': [200, TAGS.slice(1)] })
  click('button', 'Rename Exam')
  saveName('Test')

  expect(await screen.findByText("This tag doesn't exist anymore")).toBeInTheDocument()
  expect(screen.getByLabelText('Name')).toHaveValue('Test')
  await waitFor(() => expect(rows()).toHaveLength(2))
})

test.each([
  [3, 'Exam', 'It is removed from 4 notes. The notes stay.'],
  [7, 'Practice', 'It is removed from 1 note. The note stays.'],
  [4, 'Reading', 'No note uses it.'],
])('deleting tag %s asks first and says what happens', async (id, name, text) => {
  await openTags()
  const button = screen.getByRole('button', { name: `Delete ${name}` })
  button.focus()
  fireEvent.click(button)
  expect(screen.getByRole('dialog', { name: `Delete “${name}”?` })).toHaveTextContent(text)
  fireEvent.click(inWindow().getByRole('button', { name: 'Cancel' }))
  expect(button).toHaveFocus()
  expect(rows()).toHaveLength(3)
  expect(requests(`DELETE /tags/${id}`)).toHaveLength(0)

  // Already deleted in another tab is as good as deleted now.
  answers({ [`DELETE /tags/${id}`]: id === 3 ? [404, {}] : [204, null], 'GET /tags': NEVER })
  click('button', `Delete ${name}`)
  fireEvent.click(inWindow().getByRole('button', { name: 'Delete tag' }))

  await waitFor(() => expect(rows()).toHaveLength(2))
  expect(page().queryByText(name)).not.toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  // Its button is gone, so the keyboard continues at the start of the page.
  await waitFor(() => expect(screen.getByRole('main')).toHaveFocus())
})
