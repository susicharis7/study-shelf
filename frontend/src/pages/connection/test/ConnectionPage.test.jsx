import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { answers, notesPage, openApp, resetApi, USER } from '../../../test/fakeApi'

beforeEach(resetApi)

test('says that it is checking the login', () => {
  answers({ 'GET /auth/me': new Promise(() => {}) })
  openApp('/')

  expect(screen.getByRole('status')).toHaveTextContent('Checking your login…')
})

test.each([
  ['no answer', undefined],
  ['a server error', [500, 'Internal Server Error']],
])('shows an error for %s, and trying again works', async (_, answer) => {
  answers({ 'GET /auth/me': answer })
  openApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent(/isn't answering/)

  answers({ 'GET /auth/me': [200, USER] })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await notesPage()).toBeInTheDocument()
})
