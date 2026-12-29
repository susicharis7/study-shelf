import { act, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  COURSES,
  note,
  openApp,
  pressEsc,
  resetApi,
  USER,
} from '../../../test/fakeApi'

const BODY = `\n  First line\n\n    <b>second</b> line  \n${'x'.repeat(600)}\n `
const LISTED = note(1, { has_more: true, review_due_date: '2031-05-04', tags: [{ id: 3, name: 'Exam' }] })
const WHOLE = { ...LISTED, body: BODY }
const text = () => screen.getByRole('region', { name: 'Text of the note' })
const inWindow = () => within(screen.getByRole('dialog'))

beforeEach(async () => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /notes': [200, { items: [LISTED], total: 1 }],
  })
  openApp('/')
  await screen.findByRole('button', { name: 'Expand Note 1' })
})

test('loads the whole note and shows its text exactly as it was written', async () => {
  let answer
  answers({ 'GET /notes/1': new Promise((resolve) => (answer = resolve)) })
  click('button', 'Expand Note 1')

  expect(screen.getByRole('dialog', { name: 'Note 1' })).toHaveTextContent('Databases')
  expect(text()).toHaveTextContent('Loading…')
  expect(text()).toHaveFocus()
  // Tab can come back to it.
  expect(text()).toHaveAttribute('tabindex', '0')
  expect(inWindow().getByText('4 May 2031')).toBeInTheDocument()

  // The whole note is newer than the list.
  await act(async () => answer([200, { ...WHOLE, title: 'New title', status: 'done' }]))
  expect(text().textContent).toBe(BODY)
  expect(text()).toHaveClass('whitespace-pre-wrap')
  expect(text().querySelector('b')).toBeNull()
  expect(screen.getByRole('dialog', { name: 'New title' })).toHaveTextContent('Done')
  expect(inWindow().getByText('Exam')).not.toHaveClass('truncate')
})

test.each([
  ['its button', () => click('button', 'Close')],
  ['Esc', pressEsc],
])('%s closes the window', (_, close) => {
  answers({ 'GET /notes/1': [200, WHOLE] })
  click('button', 'Expand Note 1')
  close()

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('says when the note has no text', async () => {
  answers({ 'GET /notes/1': [200, { ...WHOLE, body: '' }] })
  click('button', 'Expand Note 1')

  await waitFor(() => expect(text()).toHaveTextContent('This note has no text.'))
})

test('says when the note was deleted in another tab', async () => {
  answers({ 'GET /notes/1': [404, {}] })
  click('button', 'Expand Note 1')

  expect(await screen.findByRole('alert')).toHaveTextContent("This note doesn't exist anymore")
  expect(within(screen.getByRole('dialog')).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
})

test('shows an error and can try again', async () => {
  click('button', 'Expand Note 1')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /notes/1': [200, WHOLE] })
  screen.getByRole('button', { name: 'Try again' }).focus()
  click('button', 'Try again')
  expect(text()).toHaveFocus()
  expect(text()).toHaveTextContent('Loading…')
  await waitFor(() => expect(text().textContent).toBe(BODY))
})
