import { screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { answers, loginPage, openApp, refused, resetApi, submitForm, USER } from '../../../test/fakeApi'

beforeEach(async () => {
  resetApi()
  openApp('/login')
  await loginPage()
})

test('a wrong password shows an error and keeps the email', async () => {
  answers({ 'POST /auth/login': [401, { detail: 'Wrong email or password' }] })
  submitForm('Log in')

  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
  expect(screen.getByLabelText('Email')).toHaveValue(USER.email)
})

test('explains the refused fields and selects the first one', async () => {
  answers({ 'POST /auth/login': refused('email', 'password') })
  submitForm('Log in')

  const email = screen.getByLabelText('Email')
  await waitFor(() => expect(email).toHaveFocus())
  expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
    'Enter your password, at most 128 characters.',
  )
})
