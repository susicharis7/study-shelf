import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import {
  answers,
  click,
  loginPage,
  notesPage,
  openApp,
  requests,
  resetApi,
  submitForm,
  USER,
} from '../../../test/fakeApi'

const CONFIRM = 'POST /daily-email/confirm'
const TOO_OLD = "This link doesn't work any more"

const title = (name) => screen.findByRole('heading', { name })

beforeEach(resetApi)

async function openLink() {
  openApp('/confirm-email#a.signed.text')
  await title('Confirm your email')
}

test('without a login, only the button confirms the address', async () => {
  answers({ [CONFIRM]: [204, null] })
  await openLink()
  expect(window.location.pathname).toBe('/confirm-email')
  // Some mail programs open links on their own. That must not count.
  expect(requests(CONFIRM)).toHaveLength(0)

  click('button', 'Confirm this address')

  // The button is gone, so the keyboard continues at the title.
  const confirmed = await title('Your address is confirmed')
  await waitFor(() => expect(confirmed).toHaveFocus())
  await waitFor(() => expect(document.title).toBe('Your address is confirmed · Study Shelf'))
  expect(requests(CONFIRM).map(({ body }) => JSON.parse(body))).toEqual([{ token: 'a.signed.text' }])
  expect(screen.getByRole('link', { name: 'Open Study Shelf' })).toHaveAttribute('href', '/')
})

test('works for a student who is logged in too', async () => {
  answers({ 'GET /auth/me': [200, USER], [CONFIRM]: [204, null] })
  await openLink()
  click('button', 'Confirm this address')
  await title('Your address is confirmed')
  click('link', 'Open Study Shelf')

  expect(await notesPage()).toBeInTheDocument()
})

test('a wrong or old link leads to the page that sends a new one, after the login', async () => {
  answers({
    [CONFIRM]: [422, { detail: TOO_OLD }],
    'POST /auth/login': [200, USER],
    'GET /daily-email': [200, { on: true, confirmed: false }],
  })
  await openLink()
  click('button', 'Confirm this address')
  const tooOld = await title(TOO_OLD)
  await waitFor(() => expect(tooOld).toHaveFocus())
  expect(screen.queryByRole('button')).not.toBeInTheDocument()

  click('link', 'Open Daily email')
  await loginPage()
  submitForm('Log in')
  expect(await title('Daily email')).toBeInTheDocument()
})

test('an address without the signed text is a wrong link', async () => {
  openApp('/confirm-email')

  expect(await title(TOO_OLD)).toBeInTheDocument()
  expect(requests(CONFIRM)).toHaveLength(0)
})

test('a new link in the same tab starts afresh', async () => {
  answers({ [CONFIRM]: [422, {}] })
  await openLink()
  click('button', 'Confirm this address')
  await title(TOO_OLD)

  act(() => {
    window.history.replaceState(null, '', '/confirm-email#a.newer.text')
    fireEvent.popState(window)
  })

  expect(await title('Confirm your email')).toBeInTheDocument()
})

test('says when the API does not answer, and can try again', async () => {
  await openLink()
  click('button', 'Confirm this address')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ [CONFIRM]: [204, null] })
  click('button', 'Confirm this address')
  expect(await title('Your address is confirmed')).toBeInTheDocument()
})

test('a second click while confirming sends nothing', async () => {
  answers({ [CONFIRM]: new Promise(() => {}) })
  await openLink()
  click('button', 'Confirm this address')
  click('button', 'Confirming…')

  expect(requests(CONFIRM)).toHaveLength(1)
})
