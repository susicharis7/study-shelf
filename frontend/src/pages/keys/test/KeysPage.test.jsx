import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  loginPage,
  NOT_LOGGED_IN,
  openApp,
  requests,
  resetApi,
  saveName,
  USER,
} from '../../../test/fakeApi'

const KEY = 'shelf_EXAMPLE-not-a-real-key'
const LAPTOP = { id: 4, name: 'Claude Code on my laptop', created_at: '2026-12-27T12:00:00Z' }
const UNIVERSITY = { id: 2, name: 'University computer', created_at: '2026-12-22T12:00:00Z' }
const NEW = { id: 9, name: 'Tablet', created_at: '2026-12-28T12:00:00Z' }

const rows = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('listitem')
    .map((row) => row.textContent)
const LAPTOP_ROW = 'Claude Code on my laptopCreated 27 December 2026'
const UNIVERSITY_ROW = 'University computerCreated 22 December 2026'

beforeEach(() => {
  resetApi()
  localStorage.clear()
  sessionStorage.clear()
  answers({ 'GET /auth/me': [200, USER], 'GET /keys': [200, [LAPTOP, UNIVERSITY]] })
})

async function openKeys() {
  openApp('/keys')
  await screen.findByText(LAPTOP.name)
}

async function addKey() {
  answers({ 'POST /keys': [201, { ...NEW, key: KEY }] })
  click('button', 'Add key')
  saveName('  Tablet ')
  await screen.findByRole('dialog', { name: 'Your new key' })
}

test('the sidebar opens the list of keys, with the day each was created', async () => {
  openApp('/')
  fireEvent.click(await screen.findByRole('link', { name: 'Access keys' }))
  expect(screen.getByText('Loading your keys…')).toBeInTheDocument()
  await screen.findByText(LAPTOP.name)

  expect(window.location.pathname).toBe('/keys')
  expect(screen.getByRole('link', { name: 'Access keys' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByText(/With a key, an AI agent/)).toBeInTheDocument()
  expect(rows()).toEqual([LAPTOP_ROW, UNIVERSITY_ROW])
})

test('without keys, the page says what they are for and offers to add one', async () => {
  answers({ 'GET /keys': [200, []] })
  openApp('/keys')
  await screen.findByText('No access keys yet')

  await addKey()
  click('button', 'Done')
  expect(rows()).toEqual(['TabletCreated 28 December 2026'])
  // The button that opened the window is gone, so the keyboard continues at the start of the page.
  expect(screen.getByRole('main')).toHaveFocus()
})

test('shows an error when the keys can not be loaded, and can try again', async () => {
  answers({ 'GET /keys': undefined })
  openApp('/keys')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(screen.queryByRole('button', { name: 'Add key' })).not.toBeInTheDocument()

  answers({ 'GET /keys': [200, [LAPTOP]] })
  click('button', 'Try again')
  await waitFor(() => expect(rows()).toEqual([LAPTOP_ROW]))
})

test('a new key is shown once, first in the list, and is kept nowhere', async () => {
  await openKeys()
  await addKey()
  expect(JSON.parse(requests('POST /keys')[0].body)).toEqual({ name: 'Tablet' })
  expect(screen.getByText(KEY)).toBeInTheDocument()

  click('button', 'Done')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(rows()).toEqual(['TabletCreated 28 December 2026', LAPTOP_ROW, UNIVERSITY_ROW])
  expect(document.body).not.toHaveTextContent(KEY)
  expect(window.location.href + JSON.stringify(window.history.state)).not.toContain(KEY)
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
})

test('a key name has at most 50 characters', async () => {
  await openKeys()
  click('button', 'Add key')
  saveName('k'.repeat(51))

  expect(screen.getByText('Use at most 50 characters. This name has 51.')).toBeInTheDocument()
  expect(requests('POST /keys')).toHaveLength(0)
})

test('when the answer to a new key gets lost, the list shows if it was created', async () => {
  await openKeys()
  answers({ 'POST /keys': undefined, 'GET /keys': [200, [NEW, LAPTOP, UNIVERSITY]] })
  click('button', 'Add key')
  saveName('Tablet')

  expect(await screen.findByText(/Study Shelf isn't answering/)).toBeInTheDocument()
  await waitFor(() => expect(rows()).toHaveLength(3))
})

test('removing a key asks first and says what happens', async () => {
  await openKeys()
  const button = screen.getByRole('button', { name: `Remove ${LAPTOP.name}` })
  button.focus()
  fireEvent.click(button)
  expect(screen.getByRole('dialog', { name: `Remove “${LAPTOP.name}”?` })).toHaveTextContent(
    'The agent that uses this key loses access at once.',
  )
  click('button', 'Cancel')
  expect(button).toHaveFocus()
  expect(requests('DELETE /keys/4')).toHaveLength(0)

  answers({ 'DELETE /keys/4': [204, null] })
  fireEvent.click(button)
  click('button', 'Remove key')
  expect(screen.getByRole('button', { name: 'Removing…' })).toBeInTheDocument()
  await waitFor(() => expect(rows()).toEqual([UNIVERSITY_ROW]))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('a key that was already removed counts as removed, and another error does not', async () => {
  await openKeys()
  answers({ 'DELETE /keys/2': [500, {}], 'DELETE /keys/4': [404, {}] })
  click('button', `Remove ${UNIVERSITY.name}`)
  click('button', 'Remove key')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(rows()).toHaveLength(2)
  click('button', 'Cancel')

  click('button', `Remove ${LAPTOP.name}`)
  click('button', 'Remove key')
  await waitFor(() => expect(rows()).toEqual([UNIVERSITY_ROW]))
})

test('after the login has ended, the page asks to log in again', async () => {
  answers({ 'GET /keys': NOT_LOGGED_IN })
  openApp('/keys')

  expect(await loginPage()).toBeInTheDocument()
})
