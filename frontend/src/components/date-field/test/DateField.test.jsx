import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import DateField from '../DateField'

const field = () => screen.getByRole('button', { name: /^Review by/ })
const calendar = () => screen.queryByRole('dialog', { name: 'Choose a date' })
const button = (name) => within(calendar()).getByRole('button', { name })
const press = (key) => fireEvent.keyDown(document.activeElement, { key })

function Form({ start }) {
  const [day, setDay] = useState(start)
  return (
    <>
      <DateField label="Review by" value={day} onChange={setDay} />
      <output>{String(day)}</output>
      <button>Next field</button>
    </>
  )
}

function open(start = null) {
  render(<Form start={start} />)
  fireEvent.click(field())
}

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 25, 12), toFake: ['Date'] }))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

test('opens at the chosen day, with weeks that start on Monday', () => {
  open('2027-02-14')

  expect(field()).toHaveTextContent('14 February 2027')
  expect(screen.getByRole('grid', { name: 'February 2027' })).toBeInTheDocument()
  expect(document.querySelector('th')).toHaveTextContent('Mo')
  // This month needs only four weeks, but the buttons below must stay in place.
  expect(document.querySelectorAll('tbody tr')).toHaveLength(6)
  expect(button('Sunday, 14 February 2027, selected')).toHaveFocus()
})

test('without a day it opens today, and choosing a day closes it', () => {
  open()
  expect(field()).toHaveTextContent('Choose a date')
  expect(button('Today, Friday, 25 December 2026')).toHaveFocus()

  fireEvent.click(button('Go to the Next Month'))
  fireEvent.click(button('Friday, 1 January 2027'))

  expect(field()).toHaveTextContent('1 January 2027')
  expect(field()).toHaveFocus()
  expect(calendar()).not.toBeInTheDocument()
})

test('the arrow keys move through the days, also into the next month', () => {
  open('2026-12-31')
  press('ArrowRight')

  expect(button('Friday, 1 January 2027')).toHaveFocus()
})

test('Today and Clear choose and close', () => {
  open('2027-02-14')
  fireEvent.click(button('Today'))
  expect(field()).toHaveTextContent('25 December 2026')

  fireEvent.click(field())
  fireEvent.click(button('Clear'))
  expect(field()).toHaveTextContent('Choose a date')
  expect(calendar()).not.toBeInTheDocument()
})

test('Esc and another field close it without a change', () => {
  open('2027-02-14')
  press('Escape')
  expect(calendar()).not.toBeInTheDocument()
  expect(field()).toHaveFocus()

  fireEvent.click(field())
  screen.getByRole('button', { name: 'Next field' }).focus()
  fireEvent.blur(field(), { relatedTarget: document.activeElement })
  expect(calendar()).not.toBeInTheDocument()
  expect(field()).toHaveTextContent('14 February 2027')
})

test('choosing the chosen day again keeps it', () => {
  open('2027-02-14')
  fireEvent.click(button(/14 February/))

  expect(field()).toHaveTextContent('14 February 2027')
})

test.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Santiago'])(
  'the day stays the same in %s',
  (name) => {
    vi.stubEnv('TZ', name)
    open('2026-09-06')
    expect(field()).toHaveTextContent('6 September 2026')
    fireEvent.click(button('Sunday, 6 September 2026, selected'))

    expect(screen.getByText('2026-09-06')).toBeInTheDocument()
  },
)
