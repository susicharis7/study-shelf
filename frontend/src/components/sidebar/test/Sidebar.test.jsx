import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  loginPage,
  notesPage,
  openApp,
  requests,
  resetApi,
  USER,
} from '../../../test/fakeApi'

const logOutButton = () => screen.getByRole('button', { name: 'Log out' })

beforeEach(async () => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()
})

test('shows the account and marks the current page', () => {
  expect(screen.getByText(USER.email)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /All notes/ })).toHaveAttribute('aria-current', 'page')
})

test('logging out tells the API and returns to the login page', async () => {
  answers({ 'POST /auth/logout': [204, null] })
  fireEvent.click(logOutButton())

  expect(await loginPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
  expect(requests('POST /auth/logout')).toHaveLength(1)
  expect(screen.queryByText(USER.email)).not.toBeInTheDocument()
})

test.each([
  ['no answer', undefined],
  ['a server error', [500, 'Internal Server Error']],
])('with %s, the user stays on the page, sees an error and can try again', async (_, answer) => {
  answers({ 'POST /auth/logout': answer })
  fireEvent.click(logOutButton())

  expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't confirm that you are logged out")
  expect(await notesPage()).toBeInTheDocument()

  answers({ 'POST /auth/logout': [204, null] })
  fireEvent.click(logOutButton())
  expect(await loginPage()).toBeInTheDocument()
})

test('a second click while logging out sends nothing', async () => {
  answers({ 'POST /auth/logout': new Promise(() => {}) })
  fireEvent.click(logOutButton())
  fireEvent.click(await screen.findByRole('button', { name: 'Logging out…' }))

  expect(requests('POST /auth/logout')).toHaveLength(1)
})
