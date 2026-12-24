import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { getMe } from './services/api'
import { useLogin } from './stores/login'

const USER = { id: '6f1c1f0e-0000-4000-8000-000000000001', email: 'student@example.com' }
const PASSWORD = 'a long enough password'
const NOT_LOGGED_IN = [401, { detail: 'Not logged in' }]
const UNREACHABLE = /isn't answering/

let api

/** Sets what the API answers, for example `{ 'GET /auth/me': [200, USER] }`. */
function answers(changes) {
  Object.assign(api, changes)
}

function requests(name) {
  return fetch.mock.calls.filter(
    ([url, { method }]) => `${method} ${url.replace('http://api.test/api', '')}` === name,
  )
}

function open(address) {
  window.history.replaceState(null, '', address)
  return render(<App />)
}

function submit({ email = USER.email, password = PASSWORD, button }) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

const refused = (...fields) => [
  422,
  { detail: fields.map((field) => ({ type: 'x', loc: ['body', field], msg: 'x' })) },
]
const loginPage = () => screen.findByRole('button', { name: 'Log in' })
const registerPage = () => screen.findByRole('button', { name: 'Create account' })
const notesPage = () => screen.findByRole('heading', { name: 'All notes' })

beforeEach(() => {
  useLogin.setState(useLogin.getInitialState())
  api = { 'GET /auth/me': NOT_LOGGED_IN }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, { method }) => {
      const answer = await api[`${method} ${url.replace('http://api.test/api', '')}`]
      if (!answer) throw new TypeError('Failed to fetch')
      const [status, body] = answer
      return new Response(JSON.stringify(body), { status })
    }),
  )
})

test('says that it is checking the login', () => {
  answers({ 'GET /auth/me': new Promise(() => {}) })
  open('/')

  expect(screen.getByRole('status')).toHaveTextContent('Checking your login…')
})

test('a reload keeps the user logged in, and the request carries the cookie', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  open('/')

  expect(await notesPage()).toBeInTheDocument()
  expect(requests('GET /auth/me')[0][1].credentials).toBe('include')
})

test.each([
  ['no answer', undefined],
  ['a server error', [500, 'Internal Server Error']],
])('shows an error for %s, and trying again works', async (_, answer) => {
  answers({ 'GET /auth/me': answer })
  open('/')
  expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE)

  answers({ 'GET /auth/me': [200, USER] })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await notesPage()).toBeInTheDocument()
})

test('a visitor goes to the login page, then back to the page they wanted', async () => {
  answers({ 'POST /auth/login': [200, USER] })
  open('/?from=a-link')
  await loginPage()
  expect(window.location.pathname).toBe('/login')

  submit({ button: 'Log in' })

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname + window.location.search).toBe('/?from=a-link')
  expect(JSON.parse(requests('POST /auth/login')[0][1].body)).toEqual({
    email: USER.email,
    password: PASSWORD,
  })
})

test('registering through the link logs in and also returns to the wanted page', async () => {
  answers({ 'POST /auth/register': [201, USER] })
  open('/?from=a-link')
  await loginPage()
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await registerPage()

  submit({ button: 'Create account' })

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.search).toBe('?from=a-link')
})

test.each(['/login', '/register', '/unknown'])('a logged-in user leaves %s', async (address) => {
  answers({ 'GET /auth/me': [200, USER] })
  open(address)

  expect(await notesPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/')
})

test('a visitor at an unknown address goes to the login page', async () => {
  open('/unknown')

  expect(await loginPage()).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
})

test('an expired login returns to the login page', async () => {
  answers({ 'GET /auth/me': [200, USER] })
  open('/')
  await notesPage()

  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  await act(() => getMe().catch(() => {}))

  expect(await loginPage()).toBeInTheDocument()
})

test('a wrong password shows an error and keeps the email', async () => {
  answers({ 'POST /auth/login': [401, { detail: 'Wrong email or password' }] })
  open('/login')
  await loginPage()

  submit({ button: 'Log in' })

  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
  expect(screen.getByLabelText('Email')).toHaveValue(USER.email)
})

test.each([
  ['/login', 'Log in', 'POST /auth/login', 'Enter your password, at most 128 characters.'],
  [
    '/register',
    'Create account',
    'POST /auth/register',
    'The password must have 12 to 128 characters.',
  ],
])('%s explains refused fields and selects the first one', async (address, button, name, text) => {
  answers({ [name]: refused('email', 'password') })
  open(address)
  await screen.findByRole('button', { name: button })

  submit({ button })

  const email = screen.getByLabelText('Email')
  await waitFor(() => expect(email).toHaveFocus())
  expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(text)
})

test('only the refused field is marked', async () => {
  answers({ 'POST /auth/register': refused('password') })
  open('/register')
  await registerPage()

  submit({ button: 'Create account' })

  await waitFor(() => expect(screen.getByLabelText('Password')).toBeInvalid())
  expect(screen.getByLabelText('Email')).toBeValid()
})

test('says when an email is already registered', async () => {
  answers({ 'POST /auth/register': [409, { detail: 'This email is already registered' }] })
  open('/register')
  await registerPage()

  submit({ button: 'Create account' })

  await waitFor(() => expect(screen.getByLabelText('Email')).toBeInvalid())
  expect(screen.getByText('This email is already registered.')).toBeInTheDocument()
})

test('a form says when the API does not answer, and can be sent again', async () => {
  open('/login')
  await loginPage()
  submit({ button: 'Log in' })
  expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE)

  answers({ 'POST /auth/login': [200, USER] })
  fireEvent.click(await loginPage())

  expect(await notesPage()).toBeInTheDocument()
})

test('a form cannot be sent twice', async () => {
  answers({ 'POST /auth/login': new Promise(() => {}) })
  open('/login')
  await loginPage()

  submit({ button: 'Log in' })
  fireEvent.click(await screen.findByRole('button', { name: 'Logging in…' }))

  expect(requests('POST /auth/login')).toHaveLength(1)
})
