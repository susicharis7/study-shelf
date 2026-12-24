import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { vi } from 'vitest'
import App from '../App'
import { useLogin } from '../stores/login'

export const USER = { id: '6f1c1f0e-0000-4000-8000-000000000001', email: 'student@example.com' }
export const PASSWORD = 'a long enough password'
export const NOT_LOGGED_IN = [401, { detail: 'Not logged in' }]

let api

function nameOf(url, method) {
  return `${method} ${url.replace('http://api.test/api', '')}`
}

/** Starts a test as a visitor. A request without a set answer fails, like an API that is down. */
export function resetApi() {
  useLogin.setState(useLogin.getInitialState())
  api = { 'GET /auth/me': NOT_LOGGED_IN }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, { method }) => {
      const answer = await api[nameOf(url, method)]
      if (!answer) throw new TypeError('Failed to fetch')
      const [status, body] = answer
      return new Response(body && JSON.stringify(body), { status })
    }),
  )
}

/** Sets what the API answers, for example `{ 'GET /auth/me': [200, USER] }`. */
export function answers(changes) {
  Object.assign(api, changes)
}

/** The `422` answer that refuses these fields. */
export function refused(...fields) {
  return [422, { detail: fields.map((field) => ({ type: 'x', loc: ['body', field], msg: 'x' })) }]
}

/** The options of every request that was sent to this endpoint. */
export function requests(name) {
  return fetch.mock.calls
    .filter(([url, { method }]) => nameOf(url, method) === name)
    .map(([, options]) => options)
}

export function openApp(address) {
  window.history.replaceState(null, '', address)
  return render(createElement(App))
}

export function submitForm(button) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: USER.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: PASSWORD } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

export const loginPage = () => screen.findByRole('button', { name: 'Log in' })
export const registerPage = () => screen.findByRole('button', { name: 'Create account' })
export const notesPage = () => screen.findByRole('heading', { name: 'All notes' })
