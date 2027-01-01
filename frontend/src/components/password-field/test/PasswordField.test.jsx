import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  loginPage,
  notesPage,
  openApp,
  PASSWORD,
  registerPage,
  requests,
  resetApi,
  submitForm,
  USER,
} from '../../../test/fakeApi'

beforeEach(resetApi)

const field = () => screen.getByLabelText('Password')

test.each([
  ['/login', loginPage],
  ['/register', registerPage],
])('the eye shows and hides the password at %s', async (address, page) => {
  openApp(address)
  await page()
  fireEvent.change(field(), { target: { value: PASSWORD } })
  expect(field()).toHaveAttribute('type', 'password')

  click('button', 'Show password')
  expect(field()).toHaveAttribute('type', 'text')
  expect(field()).toHaveValue(PASSWORD)

  click('button', 'Hide password')
  expect(field()).toHaveAttribute('type', 'password')
  expect(field()).toHaveValue(PASSWORD)
  // The eye must not send the form.
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('logging in works while the password is shown', async () => {
  answers({ 'POST /auth/login': [200, USER] })
  openApp('/login')
  await loginPage()
  click('button', 'Show password')

  submitForm('Log in')

  expect(await notesPage()).toBeInTheDocument()
  expect(JSON.parse(requests('POST /auth/login')[0].body).password).toBe(PASSWORD)
})
