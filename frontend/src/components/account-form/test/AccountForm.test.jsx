import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  loginPage,
  notesPage,
  openApp,
  requests,
  resetApi,
  submitForm,
  USER,
} from '../../../test/fakeApi'

beforeEach(async () => {
  resetApi()
  openApp('/login')
  await loginPage()
})

test('says when the API does not answer, and can be sent again', async () => {
  submitForm('Log in')
  expect(await screen.findByRole('alert')).toHaveTextContent(/isn't answering/)

  answers({ 'POST /auth/login': [200, USER] })
  fireEvent.click(await loginPage())

  expect(await notesPage()).toBeInTheDocument()
})

test('cannot be sent twice', async () => {
  answers({ 'POST /auth/login': new Promise(() => {}) })
  submitForm('Log in')
  fireEvent.click(await screen.findByRole('button', { name: 'Logging in…' }))

  expect(requests('POST /auth/login')).toHaveLength(1)
})
