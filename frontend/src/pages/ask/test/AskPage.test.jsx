import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import {
  answers,
  click,
  COURSES,
  loginPage,
  logOut,
  NOT_LOGGED_IN,
  note,
  openApp,
  refused,
  requests,
  resetApi,
  submitForm,
  USER,
} from '../../../test/fakeApi'

const JOINS = { number: 1, note_id: 7, title: 'Joins', course_name: 'Databases' }
const VIEWS = { number: 2, note_id: 9, title: 'Views', course_name: 'Databases' }
const answered = (answer, sources = [JOINS], notes_left = 0) => [
  200,
  { answer, sources, notes_left },
]
const NOT_FOUND = answered(null, [])
const field = () => screen.getByLabelText('Your question')
const sent = () => requests('POST /ask').map(({ body }) => JSON.parse(body))
const chat = () => within(screen.getByRole('log', { name: 'Chat' }))
const intro = () => screen.queryByRole('heading', { name: 'Ask your notes a question' })

beforeEach(() => {
  resetApi()
  answers({
    'GET /auth/me': [200, USER],
    'GET /courses': [200, COURSES],
    'GET /notes/7': [200, { ...note(7, { title: 'Joins' }), body: 'Joins join rows.' }],
    'POST /ask': answered('They join rows [1].'),
  })
})

async function open() {
  openApp('/ask')
  await screen.findByLabelText('Your question')
}

function ask(question) {
  fireEvent.change(field(), { target: { value: question } })
  fireEvent.submit(field().form)
}

/** Lets a test decide when the API answers. */
function answerLater() {
  let answer
  answers({ 'POST /ask': new Promise((resolve) => (answer = resolve)) })
  return (value) => act(async () => answer(value))
}

// Asking

test('before the first question, the page says what leaves the app', async () => {
  await open()

  expect(intro()).toBeInTheDocument()
  expect(screen.getByText(/go to Groq, an AI service/)).toHaveTextContent(
    'can keep them for up to 30 days',
  )
  expect(screen.getByRole('link', { name: 'Ask' })).toHaveAttribute('aria-current', 'page')
  expect(screen.queryByRole('button', { name: 'New chat' })).not.toBeInTheDocument()
})

test('a question gets an answer with links to its notes', async () => {
  const answer = answerLater()
  await open()
  ask('  What do   joins do? ')

  expect(chat().getByText('What do joins do?')).toBeInTheDocument()
  expect(chat().getByText('Reading your notes…')).toBeInTheDocument()
  expect(intro()).not.toBeInTheDocument()
  expect(field()).toHaveValue('')
  // The next question has to wait, but it can be written already.
  ask('And views?')
  expect(field()).toHaveValue('And views?')
  expect(sent()).toEqual([{ question: 'What do joins do?', history: [] }])

  await answer(answered('Joins [1] and views [2].\n<b>Not HTML</b>', [JOINS, VIEWS]))
  expect(chat().queryByText('Reading your notes…')).not.toBeInTheDocument()
  expect(chat().getByRole('link', { name: '[1] Joins' })).toHaveAttribute('href', '/notes/7')
  expect(chat().getByRole('link', { name: '[2] Views' })).toHaveAttribute('href', '/notes/9')
  expect(chat().getByRole('link', { name: /^1 ?Joins · Databases$/ })).toHaveAttribute('href', '/notes/7')
  expect(chat().getByRole('link', { name: /^2 ?Views · Databases$/ })).toHaveAttribute('href', '/notes/9')
  expect(chat().getByText(/<b>Not HTML<\/b>/)).toBeInTheDocument()
  expect(chat().queryByText(/not searched yet/)).not.toBeInTheDocument()
})

test('more letters fly from the books while Ask works, and screen readers skip them', async () => {
  const letters = () => document.querySelectorAll('[aria-hidden="true"] [class*="animate-letter"]').length
  const answer = answerLater()
  await open()
  const calm = letters()
  ask('What?')
  expect(letters()).toBeGreaterThan(calm)
  await answer(NOT_FOUND)
  expect(letters()).toBe(calm)
})

test('code in an answer is not a link', async () => {
  answers({ 'POST /ask': answered('Use nums[1], grid[0][1] or café[1] [1]. Not [3].') })
  await open()
  ask('How?')

  expect(await chat().findAllByRole('link', { name: '[1] Joins' })).toHaveLength(1)
  expect(chat().getByText(/Use nums/)).toHaveTextContent(
    'Use nums[1], grid[0][1] or café[1] [1]. Not [3].',
  )
})

test('when the notes do not contain the answer, the page says so', async () => {
  answers({ 'POST /ask': NOT_FOUND })
  await open()
  ask('What is the capital of France?')

  expect(await chat().findByText("I couldn't find this in your notes.")).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sources' })).not.toBeInTheDocument()
})

test.each([
  [1, '1 note was not searched yet.'],
  [250, '250 notes were not searched yet.'],
])('with %i notes not searched yet, the question can be asked again', async (left, text) => {
  await open()
  ask('First')
  await chat().findByText(/They join rows/)
  answers({ 'POST /ask': answered(null, [], left) })
  ask('Second')

  expect(await chat().findByText(text)).toBeInTheDocument()
  expect(chat().getByText("I couldn't find this in the notes searched so far.")).toBeInTheDocument()
  expect(chat().queryByText(/add a note about it/)).not.toBeInTheDocument()

  answers({ 'POST /ask': answered('Found [2].', [VIEWS]) })
  click('button', 'Ask again')
  expect(field()).toHaveFocus()
  expect(await chat().findByText(/Found/)).toBeInTheDocument()
  expect(chat().queryByText(text)).not.toBeInTheDocument()
  expect(chat().getAllByText('Second')).toHaveLength(1)
  // The old answer to the same question is not part of the history.
  expect(sent()[2]).toEqual(sent()[1])
  expect(sent()[2].history).toHaveLength(1)
})

test('when **Ask again** fails, the answer from before stays', async () => {
  answers({ 'POST /ask': answered('They join rows [1].', [JOINS], 5) })
  await open()
  ask('What do joins do?')
  await chat().findByText(/They join rows/)
  answers({ 'POST /ask': [503, {}] })
  click('button', 'Ask again')

  expect(await chat().findByText(/Ask can't answer right now/)).toBeInTheDocument()
  expect(chat().getByText(/They join rows/)).toBeInTheDocument()
  expect(chat().getByRole('link', { name: '[1] Joins' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Ask again' })).not.toBeInTheDocument()

  answers({ 'POST /ask': answered('New [1].') })
  ask('And then?')
  await chat().findByText(/New/)
  expect(sent().at(-1).history).toEqual([
    { question: 'What do joins do?', answer: 'They join rows [1].' },
  ])
})

test('an empty or too long question is not sent', async () => {
  await open()
  ask('  ')
  expect(field()).toHaveFocus()
  ask('😀'.repeat(501))

  expect(field()).toBeInvalid()
  expect(field()).toHaveAccessibleDescription(/Use at most 500 characters. This question has 501./)
  expect(sent()).toEqual([])
  ask('😀'.repeat(500))
  await waitFor(() => expect(sent()).toHaveLength(1))
})

// Follow-up questions

test('a follow-up question is sent with the last four that have an answer', async () => {
  await open()
  for (let number = 1; number <= 5; number++) {
    answers({ 'POST /ask': number === 2 ? NOT_FOUND : answered(`Answer ${number} [1].`) })
    ask(`Question ${number}`)
    await waitFor(() => expect(chat().queryByText('Reading your notes…')).not.toBeInTheDocument())
  }
  answers({ 'POST /ask': [503, {}] })
  ask('Fails')
  await chat().findByText(/Ask can't answer right now/)
  answers({ 'POST /ask': answered('Last [1].') })
  ask('And then?')

  await waitFor(() => expect(sent()).toHaveLength(7))
  expect(sent().at(-1)).toEqual({
    question: 'And then?',
    history: [
      { question: 'Question 2', answer: null },
      { question: 'Question 3', answer: 'Answer 3 [1].' },
      { question: 'Question 4', answer: 'Answer 4 [1].' },
      { question: 'Question 5', answer: 'Answer 5 [1].' },
    ],
  })
})

// Problems

test.each([
  [[503, {}], "Ask can't answer right now."],
  [[409, {}], 'Your last question is still being answered. Please wait a moment.'],
  [undefined, "Study Shelf isn't answering."],
])('after a problem, the question stays and can be tried again', async (answer, reason) => {
  answers({ 'POST /ask': answer })
  await open()
  ask('What do joins do?')
  expect(await chat().findByText(new RegExp(reason))).toBeInTheDocument()
  expect(chat().getByText('What do joins do?')).toBeInTheDocument()

  answers({ 'POST /ask': answered('They join rows [1].') })
  click('button', 'Try again')
  expect(field()).toHaveFocus()
  expect(chat().getByText('Reading your notes…')).toBeInTheDocument()
  expect(await chat().findByText(/They join rows/)).toBeInTheDocument()
  expect(chat().getAllByText('What do joins do?')).toHaveLength(1)
  expect(sent()[1]).toEqual(sent()[0])
})

test('only the last question can be tried again', async () => {
  answers({ 'POST /ask': [503, {}] })
  await open()
  ask('First')
  await chat().findByText(/Ask can't answer right now/)
  ask('Second')

  await waitFor(() => expect(chat().getAllByText(/Ask can't answer right now/)).toHaveLength(2))
  expect(chat().getAllByRole('button', { name: 'Try again' })).toHaveLength(1)
})

test('after the last question of the day there is no **Try again**', async () => {
  answers({ 'POST /ask': [429, {}] })
  await open()
  ask('One too many?')

  const reason = "You've asked 20 questions today. You can ask again tomorrow."
  expect(await chat().findByText(reason)).toBeInTheDocument()
  expect(chat().getByText('One too many?')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
})

test('a question that the API can not read has no **Try again**', async () => {
  answers({ 'POST /ask': refused('question') })
  await open()
  ask('What?')

  const reason = "This question has characters that can't be used."
  expect(await chat().findByText(reason)).toBeInTheDocument()
  expect(chat().getByText('What?')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
})

test('an answer may take longer than other requests', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  await open()
  expect(Math.max(...timeout.mock.calls.flat())).toBe(10_000)
  ask('What?')
  expect(timeout).toHaveBeenLastCalledWith(120_000)
  timeout.mockRestore()
})

// How long the chat stays

test('the chat and a half-written question are still there after reading a source', async () => {
  await open()
  ask('What do joins do?')
  await chat().findByText(/They join rows/)
  fireEvent.change(field(), { target: { value: 'And wh' } })
  click('link', /^1 ?Joins · Databases$/)
  expect(await screen.findByRole('heading', { name: 'Joins', level: 1 })).toBeInTheDocument()

  click('link', 'Back to Ask')
  expect(chat().getByText(/They join rows/)).toBeInTheDocument()
  expect(field()).toHaveValue('And wh')
  expect(sent()).toHaveLength(1)
})

test('**New chat** clears the chat, and a late answer does not bring it back', async () => {
  const answer = answerLater()
  await open()
  ask('Old question')
  click('button', 'New chat')
  expect(intro()).toBeInTheDocument()
  expect(field()).toHaveFocus()

  const newAnswer = answerLater()
  ask('New question')
  await answer(answered('Old answer [1].'))
  expect(chat().queryByText(/Old/)).not.toBeInTheDocument()
  expect(chat().getByText('Reading your notes…')).toBeInTheDocument()
  await newAnswer(answered('It is new [1].'))
  expect(chat().getByText(/It is new/)).toBeInTheDocument()
  expect(sent().at(-1)).toEqual({ question: 'New question', history: [] })
})

test('logging out removes the chat', async () => {
  await open()
  ask('What do joins do?')
  await chat().findByText(/They join rows/)
  fireEvent.change(field(), { target: { value: 'Half-written' } })
  answers({ 'POST /auth/logout': [204, null], 'POST /auth/login': [200, USER] })
  logOut()
  await loginPage()
  submitForm('Log in')
  fireEvent.click(await screen.findByRole('link', { name: 'Ask' }))

  expect(await screen.findByLabelText('Your question')).toHaveValue('')
  expect(intro()).toBeInTheDocument()
})

test('another student never sees the chat, not even an answer that arrives late', async () => {
  const answer = answerLater()
  await open()
  ask('Private question')
  answers({ 'GET /auth/me': [200, { id: 'another-id', email: 'second@example.com' }] })
  fireEvent.focus(window)
  await screen.findByText('second@example.com')
  await answer(answered('Private answer [1].'))

  await waitFor(() => expect(intro()).toBeInTheDocument())
  expect(screen.queryByText(/Private/)).not.toBeInTheDocument()
})

test('after an expired login, the same student finds the chat again', async () => {
  answers({ 'POST /ask': [401, {}] })
  await open()
  ask('What do joins do?')
  await loginPage()
  answers({ 'POST /auth/login': [200, USER], 'POST /ask': answered('They join rows [1].') })
  submitForm('Log in')

  expect(await screen.findByText('Your login had expired.')).toBeInTheDocument()
  click('button', 'Try again')
  expect(await chat().findByText(/They join rows/)).toBeInTheDocument()
})

test('a half-written question survives an expired login too', async () => {
  await open()
  fireEvent.change(field(), { target: { value: 'What do jo' } })
  answers({ 'GET /auth/me': NOT_LOGGED_IN })
  fireEvent.focus(window)
  await loginPage()
  answers({ 'GET /auth/me': [200, USER], 'POST /auth/login': [200, USER] })
  submitForm('Log in')

  expect(await screen.findByLabelText('Your question')).toHaveValue('What do jo')
})

// Without notes

test.each([
  ['a course', [], /Ask answers from your notes. Add a course first/],
  ['a note', [{ id: 5, name: 'Databases', note_count: 0 }], 'No notes yet'],
])('a student without %s can add one instead of asking', async (_, courses, text) => {
  answers({ 'GET /courses': [200, courses] })
  openApp('/ask')

  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument()
})

test('when the shelf can not be loaded, it can be tried again', async () => {
  answers({ 'GET /courses': [500, {}] })
  openApp('/ask')
  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")

  answers({ 'GET /courses': [200, COURSES] })
  click('button', 'Try again')
  expect(await screen.findByLabelText('Your question')).toBeInTheDocument()
})
