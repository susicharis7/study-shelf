import { screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { answers, openApp, refused, registerPage, resetApi, submitForm } from '../../../test/fakeApi'

beforeEach(async () => {
  resetApi()
  openApp('/register')
  await registerPage()
})

test('hides the password and says how long it must be', () => {
  const password = screen.getByLabelText('Password')
  expect(password).toHaveAttribute('type', 'password')
  expect(password).toHaveAccessibleDescription('Use at least 12 characters.')
})

test('explains the refused fields and selects the first one', async () => {
  answers({ 'POST /auth/register': refused('email', 'password') })
  submitForm('Create account')

  const email = screen.getByLabelText('Email')
  await waitFor(() => expect(email).toHaveFocus())
  expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
    'The password must have 12 to 128 characters.',
  )
})

test('marks only the refused field', async () => {
  answers({ 'POST /auth/register': refused('password') })
  submitForm('Create account')

  await waitFor(() => expect(screen.getByLabelText('Password')).toBeInvalid())
  expect(screen.getByLabelText('Email')).toBeValid()
})

test('says when an email is already registered', async () => {
  answers({ 'POST /auth/register': [409, { detail: 'This email is already registered' }] })
  submitForm('Create account')

  await waitFor(() => expect(screen.getByLabelText('Email')).toBeInvalid())
  expect(screen.getByText('This email is already registered.')).toBeInTheDocument()
})
