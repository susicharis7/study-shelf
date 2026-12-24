import { act, fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { getMe } from '../services/api'
import {
  answers,
  loginPage,
  NOT_LOGGED_IN,
  notesPage,
  openApp,
  PASSWORD,
  registerPage,
  requests,
  resetApi,
  submitForm,
  USER,
} from './fakeApi'

beforeEach(resetApi)

test('a reload keeps the user logged in, and the request carries the cookie', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')

  expect(await notesPage()).toBeInTheDocument()
  expect(requests('GET /auth/me')[0].credentials).toBe('include')
})

test('a visitor goes to the login page, then back to the page they wanted', async () => {
  answers({ 'POST /auth/login': [200, USER] })
  openApp('/?from=a-link')
  await loginPage()
  expect(window.location.pathname).toBe('/login')

  submitForm('Log in')

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname + window.location.search).toBe('/?from=a-link')
  expect(JSON.parse(requests('POST /auth/login')[0].body)).toEqual({
    email: USER.email,
    password: PASSWORD,
  })
})

test('registering through the link logs in and also returns to the wanted page', async () => {
  answers({ 'POST /auth/register': [201, USER] })
  openApp('/?from=a-link')
  await loginPage()
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await registerPage()

  submitForm('Create account')

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.search).toBe('?from=a-link')
})

test.each(['/login', '/register', '/unknown'])('a logged-in user leaves %s', async (address) => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp(address)

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')
})

test('a visitor at an unknown address goes to the login page', async () => {
  openApp('/unknown')

  expect(await loginPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
})

test('an expired login returns to the login page', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  openApp('/')
  await notesPage()

  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))

  expect(await loginPage()).toBeInTheDocument()
})
