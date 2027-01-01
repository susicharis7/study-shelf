import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  answers,
  click,
  loginPage,
  NOT_LOGGED_IN,
  notesPage,
  openApp,
  requests,
  resetApi,
  USER,
} from '../../../test/fakeApi'

const OFF = { on: false, confirmed: false }
const WAITING = { on: true, confirmed: false }
const CONFIRMED = { on: true, confirmed: true }
const NEVER = new Promise(() => {})
const SEND = 'POST /daily-email/link'
const ONE_STEP = `One step left. Open the link we sent to ${USER.email}. It works for 24 hours.`

const EARLIER = `One step left. Open the link in our email to ${USER.email}. No email, or is it older`
const NONE_LEFT = `One step left. We've sent 3 links to ${USER.email} today. Open the newest one`

const theSwitch = () => screen.getByRole('switch', { name: 'Send me a daily review email' })
const main = () => screen.getByRole('main')
const sentStates = () => requests('PUT /daily-email').map(({ body }) => JSON.parse(body))
const later = () => {
  let answer
  const promise = new Promise((resolve) => (answer = resolve))
  return [promise, (value) => act(async () => answer(value))]
}

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER] })
})

afterEach(() => vi.restoreAllMocks())

async function openPage(state) {
  answers({ 'GET /daily-email': [200, state] })
  openApp('/daily-email')
  await screen.findByRole('switch')
}

test('the sidebar opens the page, and the switch is off at first', async () => {
  answers({ 'GET /daily-email': [200, OFF] })
  openApp('/')
  await notesPage()
  click('link', 'Daily email')
  expect(screen.getByText('Loading your setting…')).toBeInTheDocument()
  await screen.findByRole('switch')

  expect(window.location.pathname).toBe('/daily-email')
  expect(screen.getByRole('link', { name: 'Daily email' })).toHaveAttribute('aria-current', 'page')
  expect(theSwitch()).not.toBeChecked()
  expect(theSwitch()).toHaveAccessibleDescription(`Every morning at 08:00, to ${USER.email}`)
  expect(main()).toHaveTextContent('On days without such notes, you get no email.')
  expect(main()).not.toHaveTextContent('One step left')
})

test('turning it on sends the link and says what to do', async () => {
  await openPage(OFF)
  const [link, answerLink] = later()
  answers({ 'PUT /daily-email': [200, WAITING], [SEND]: link })
  // The API waits up to 20 seconds for n8n, so the page must wait longer.
  vi.spyOn(AbortSignal, 'timeout')
  fireEvent.click(theSwitch())

  // The switch moves at once.
  expect(theSwitch()).toBeChecked()
  expect(await screen.findByText(`Sending a link to ${USER.email}…`)).toBeInTheDocument()
  // A second click on the busy button sends nothing.
  click('button', 'Sending…')
  await answerLink([204, null])

  expect(main()).toHaveTextContent(ONE_STEP)
  expect(sentStates()).toEqual([{ on: true }])
  expect(requests(SEND)).toHaveLength(1)
  expect(AbortSignal.timeout).toHaveBeenCalledWith(30_000)
})

test('with a confirmed address, turning it on needs no link', async () => {
  await openPage({ on: false, confirmed: true })
  answers({ 'PUT /daily-email': [200, CONFIRMED] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(theSwitch()).not.toHaveAttribute('aria-disabled', 'true'))

  expect(theSwitch()).toBeChecked()
  expect(main()).not.toHaveTextContent('One step left')
  expect(requests(SEND)).toHaveLength(0)
})

test('turning it off works while a link is on its way, and on again sends no second one', async () => {
  await openPage(OFF)
  const [link, answerLink] = later()
  answers({ 'PUT /daily-email': [200, WAITING], [SEND]: link })
  fireEvent.click(theSwitch())
  await screen.findByText(/Sending a link/)

  answers({ 'PUT /daily-email': [200, OFF] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(sentStates()).toEqual([{ on: true }, { on: false }]))
  await answerLink([204, null])
  expect(theSwitch()).not.toBeChecked()
  expect(main()).not.toHaveTextContent('One step left')

  answers({ 'PUT /daily-email': [200, WAITING] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(main()).toHaveTextContent(ONE_STEP))
  expect(requests(SEND)).toHaveLength(1)
})

test('a second click on the switch waits for the first answer', async () => {
  await openPage(OFF)
  answers({ 'PUT /daily-email': NEVER })
  fireEvent.click(theSwitch())
  fireEvent.click(theSwitch())

  expect(sentStates()).toEqual([{ on: true }])
})

test('a link that could not be sent can be tried again', async () => {
  await openPage(OFF)
  answers({ 'PUT /daily-email': [200, WAITING], [SEND]: [503, {}] })
  fireEvent.click(theSwitch())
  expect(
    await screen.findByText("We couldn't send the email. Please try again."),
  ).toBeInTheDocument()
  expect(main()).not.toHaveTextContent('One step left')

  answers({ [SEND]: [204, null] })
  click('button', 'Try again')
  await waitFor(() => expect(main()).toHaveTextContent(ONE_STEP))
})

test('after 3 links the page says to wait, and the keyboard continues at the switch', async () => {
  await openPage(WAITING)
  answers({ [SEND]: [429, {}] })
  screen.getByRole('button', { name: 'Send again' }).focus()
  click('button', 'Send again')

  await waitFor(() => expect(main()).toHaveTextContent(NONE_LEFT))
  expect(screen.queryByRole('button', { name: /again/ })).not.toBeInTheDocument()
  await waitFor(() => expect(theSwitch()).toHaveFocus())

  // The student can come back on the next day.
  fireEvent.focus(window)
  expect(await screen.findByRole('button', { name: 'Send again' })).toBeInTheDocument()
  expect(main()).toHaveTextContent(EARLIER)
})

test('opened later, it does not claim that a link was sent, and off and on sends none', async () => {
  await openPage(WAITING)
  expect(main()).toHaveTextContent(EARLIER)
  expect(main()).not.toHaveTextContent('we sent')

  answers({ 'PUT /daily-email': [200, OFF] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(theSwitch()).not.toHaveAttribute('aria-disabled', 'true'))
  answers({ 'PUT /daily-email': [200, WAITING] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(main()).toHaveTextContent(EARLIER))
  expect(requests(SEND)).toHaveLength(0)
})

test('coming back after confirming in another tab, no step is left', async () => {
  await openPage(WAITING)
  answers({ 'GET /daily-email': [200, CONFIRMED] })
  fireEvent.focus(window)

  await waitFor(() => expect(main()).not.toHaveTextContent('One step left'))
  expect(theSwitch()).toBeChecked()
})

test('asking for a link after confirming in another tab shows the new state', async () => {
  await openPage(WAITING)
  answers({ 'GET /daily-email': [200, CONFIRMED], [SEND]: [409, {}] })
  click('button', 'Send again')

  await waitFor(() => expect(screen.queryByRole('button', { name: /Send/ })).toBeNull())
  expect(main()).not.toHaveTextContent("couldn't send")
  expect(theSwitch()).toBeChecked()
})

test('an old answer does not move the switch back', async () => {
  await openPage({ on: false, confirmed: true })
  const [old, answerOld] = later()
  answers({ 'GET /daily-email': old })
  fireEvent.focus(window)
  await waitFor(() => expect(requests('GET /daily-email')).toHaveLength(2))

  answers({ 'PUT /daily-email': [200, CONFIRMED] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(theSwitch()).not.toHaveAttribute('aria-disabled', 'true'))
  await answerOld([200, { on: false, confirmed: true }])

  expect(theSwitch()).toBeChecked()
})

test('a change that was not saved moves the switch back and says so', async () => {
  await openPage(CONFIRMED)
  answers({ 'PUT /daily-email': undefined, 'GET /daily-email': undefined })
  fireEvent.click(theSwitch())
  expect(
    await screen.findByText(/^Your change wasn't saved. Study Shelf isn't answering/),
  ).toBeInTheDocument()
  expect(theSwitch()).toBeChecked()

  answers({ 'PUT /daily-email': [200, { on: false, confirmed: true }] })
  fireEvent.click(theSwitch())
  await waitFor(() => expect(screen.queryByText(/isn't answering/)).not.toBeInTheDocument())
  expect(theSwitch()).not.toBeChecked()
})

test.each([
  ['coming back to the page', () => fireEvent.focus(window)],
  ['sending a link', () => click('button', 'Send again')],
])('%s clears the error of the switch', async (_, act) => {
  await openPage(WAITING)
  answers({ 'PUT /daily-email': undefined, 'GET /daily-email': undefined })
  fireEvent.click(theSwitch())
  await screen.findByText(/^Your change wasn't saved/)

  answers({ 'GET /daily-email': [200, WAITING], [SEND]: [204, null] })
  act()

  await waitFor(() => expect(main()).not.toHaveTextContent("wasn't saved"))
  expect(main()).toHaveTextContent('One step left')
})

test('a change whose answer got lost still counts, and the link is sent', async () => {
  await openPage(OFF)
  answers({
    'PUT /daily-email': undefined,
    'GET /daily-email': [200, WAITING],
    [SEND]: [204, null],
  })
  fireEvent.click(theSwitch())

  await waitFor(() => expect(main()).toHaveTextContent(ONE_STEP))
  expect(requests(SEND)).toHaveLength(1)
  expect(main()).not.toHaveTextContent("isn't answering")
})

test('shows an error when the setting can not be loaded, and can try again', async () => {
  openApp('/daily-email')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()

  answers({ 'GET /daily-email': [200, CONFIRMED] })
  click('button', 'Try again')
  expect(await screen.findByRole('switch')).toBeChecked()
})

test('after the login has ended, the page asks to log in again', async () => {
  answers({ 'GET /daily-email': NOT_LOGGED_IN })
  openApp('/daily-email')

  expect(await loginPage()).toBeInTheDocument()
})
