import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, test } from 'vitest'
import { useLogin } from '../../../stores/login'
import { useMessages } from '../../../stores/messages'
import { useShelf } from '../../../stores/shelf'
import { answers, click, requests, resetApi, TAGS, USER } from '../../../test/fakeApi'
import TagPicker from '../TagPicker'

const field = () => screen.getByLabelText('Tags', { selector: 'input' })
const names = () =>
  within(screen.getByRole('group'))
    .getAllByRole('button')
    .map((button) => button.textContent)
const chosen = () => screen.queryAllByRole('button', { pressed: true }).map((b) => b.textContent)
const type = (value) => fireEvent.change(field(), { target: { value } })
/** Returns whether Enter was left to the form, which would save the note. */
const pressEnter = () => fireEvent.keyDown(field(), { key: 'Enter' })

function Form({ start }) {
  const [ids, setIds] = useState(start)
  const [text, setText] = useState('')
  return (
    <>
      <TagPicker label="Tags" chosenIds={ids} text={text} onChange={setIds} onText={setText} />
      <output>{ids.join()}</output>
    </>
  )
}

function show(start = [], tags = TAGS) {
  useShelf.setState({ status: 'ready', tags })
  render(<Form start={start} />)
}

beforeEach(resetApi)

test('typing shows only the tags that match, next to the chosen ones', () => {
  show([4])
  expect(names()).toEqual(['Exam', 'Practice', 'Reading'])

  type(' PRA ')
  expect(names()).toEqual(['Practice', 'Reading', 'Create “PRA”'])
  click('button', 'Practice')

  expect(chosen()).toEqual(['Practice', 'Reading'])
  expect(field()).toHaveValue('')
  expect(field()).toHaveFocus()
})

test('a new tag is saved at once and chosen', async () => {
  show([3])
  let answer
  answers({ 'POST /tags': new Promise((resolve) => (answer = resolve)) })
  type('  Week   1 ')
  click('button', 'Create “Week 1”')
  click('button', 'Creating…')
  answers({ 'GET /tags': [200, [...TAGS, { id: 9, name: 'Week 1', note_count: 0 }]] })
  answer([201, { id: 9, name: 'Week 1', note_count: 0 }])

  await waitFor(() => expect(chosen()).toEqual(['Exam', 'Week 1']))
  expect(field()).toHaveValue('')
  expect(requests('POST /tags').map(({ body }) => body)).toEqual(['{"name":"Week 1"}'])
})

test('Enter chooses the tag with this name or creates it, and never saves the note', async () => {
  show()
  expect(pressEnter()).toBe(false)
  type('exam')
  expect(names()).toEqual(['Exam'])
  expect(pressEnter()).toBe(false)
  expect(chosen()).toEqual(['Exam'])

  // Again: it stays chosen.
  type('Exam')
  pressEnter()
  expect(screen.getByRole('status')).toHaveTextContent(/^3$/)
  expect(field()).toHaveValue('')

  const added = { id: 9, name: 'Exa', note_count: 0 }
  answers({ 'POST /tags': [201, added], 'GET /tags': [200, [added, ...TAGS]] })
  type('Exa')
  pressEnter()
  await waitFor(() => expect(chosen()).toEqual(['Exa', 'Exam']))
})

test.each([
  [409, 'You already have a tag with this name'],
  [422, "This name has characters that can't be used"],
])('after the answer %s, the name stays and the reason is shown', async (status, text) => {
  show()
  answers({ 'POST /tags': [status, {}] })
  type('Formulas')
  pressEnter()

  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(field()).toHaveValue('Formulas')
  type('Formula')
  expect(screen.queryByText(text)).not.toBeInTheDocument()
})

test('when the API does not answer, the name stays and an error is shown', async () => {
  show()
  answers({ 'POST /tags': undefined })
  type('Formulas')
  pressEnter()

  await waitFor(() => expect(useMessages.getState().list).toMatchObject([{ kind: 'error' }]))
  expect(field()).toHaveValue('Formulas')
})

test('a tag that another tab created meanwhile can be chosen, and the message goes away', async () => {
  show()
  answers({
    'POST /tags': [409, {}],
    'GET /tags': [200, [...TAGS, { id: 9, name: 'Week 1', note_count: 0 }]],
  })
  useLogin.setState({ user: USER })
  type('Week 1')
  click('button', 'Create “Week 1”')
  expect(await screen.findByText(/You already have a tag/)).toBeInTheDocument()
  fireEvent.click(await screen.findByRole('button', { name: 'Week 1' }))

  expect(chosen()).toEqual(['Week 1'])
  expect(field()).toBeValid()
})

test('a tag that is chosen while another one is created stays chosen', async () => {
  show()
  let answer
  answers({ 'POST /tags': new Promise((resolve) => (answer = resolve)) })
  type('ex')
  click('button', 'Create “ex”')
  click('button', 'Exam')
  answers({ 'GET /tags': [200, [...TAGS, { id: 9, name: 'ex', note_count: 0 }]] })
  answer([201, { id: 9, name: 'ex', note_count: 0 }])

  await waitFor(() => expect(chosen()).toEqual(['Exam', 'ex']))
})

test('a name that is too long can not be created', () => {
  show()
  type('t'.repeat(51))

  expect(screen.getByText('Use at most 50 characters. This name has 51.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Create/ })).not.toBeInTheDocument()
})

test('with 20 tags, no other one can be chosen or created', () => {
  const tags = Array.from({ length: 21 }, (_, index) => ({ id: index + 1, name: `Tag ${index}` }))
  show(tags.slice(0, 20).map(({ id }) => id), tags)
  expect(screen.getByText('You can choose at most 20 tags.')).toBeInTheDocument()

  type('Tag 20')
  pressEnter()
  expect(chosen()).toHaveLength(20)
  type('New')
  expect(screen.queryByRole('button', { name: /Create/ })).not.toBeInTheDocument()
})
