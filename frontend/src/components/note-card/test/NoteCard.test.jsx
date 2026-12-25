import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { note } from '../../../test/fakeApi'
import NoteCard from '../NoteCard'

const COURSE = { id: 5, name: 'Databases', color: 'bg-red' }
const tags = (...names) => names.map((name, id) => ({ id, name }))
const show = (changes, course = COURSE) => {
  const onExpand = vi.fn()
  const card = <NoteCard note={note(1, changes)} course={course} onExpand={onExpand} />
  render(card, { wrapper: MemoryRouter })
  return onExpand
}
const expand = () => screen.queryByRole('button', { name: 'Expand Note 1' })

/** Gives every element with this text a content that is larger than its box. */
function cutOff(text, size) {
  const real = Object.getOwnPropertyDescriptor(Element.prototype, size)
  vi.spyOn(Element.prototype, size, 'get').mockImplementation(function () {
    return this.textContent === text ? 100 : real.get.call(this)
  })
}

afterEach(() => vi.restoreAllMocks())

test('shows the title, text, course, status, date and tags', () => {
  show({ status: 'in_progress', review_due_date: '2031-05-04', tags: tags('Exam', 'Practice') })

  expect(screen.getByRole('listitem').textContent).toBe(
    'DatabasesNote 1Text of note 1In progressReview by 4 May 2031ExamPracticeExpand',
  )
  expect(screen.getByText('Databases')).toHaveClass('bg-red')
  expect(expand()).not.toBeInTheDocument()
})

test('a note without text, date and tags has only its title, course and status', () => {
  show({ preview: '' })

  expect(screen.getByRole('listitem').textContent).toBe('DatabasesNote 1To studyExpand')
  expect(expand()).not.toBeInTheDocument()
})

test('the text keeps its lines and spaces, without empty lines around it', () => {
  show({ preview: '\n  \n  if x:\n      return  1\n\n ' })

  const text = screen.getByText(/if x/)
  expect(text.textContent).toBe('  if x:\n      return  1')
  expect(text).toHaveClass('whitespace-pre-wrap')
})

test('a note of a course that is not in the list is still shown', () => {
  show({}, null)

  expect(screen.getByRole('heading', { name: 'Note 1' })).toBeInTheDocument()
})

test('HTML in a note is only text', () => {
  show({ title: '<b>Bold</b>', preview: '<img src=x onerror=alert(1)>' })

  expect(screen.getByText('<b>Bold</b>')).toBeInTheDocument()
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
  expect(document.querySelector('img, b')).toBeNull()
})

test('Expand appears when there is more text than the list has', () => {
  const onExpand = show({ has_more: true })
  fireEvent.click(expand())

  expect(onExpand).toHaveBeenCalledOnce()
})

test('two tags are shown, and Expand appears for the others', () => {
  show({ tags: tags('Exam', 'Practice', 'Reading', 'Important') })

  expect(screen.getByText('+2 more')).toBeInTheDocument()
  expect(screen.queryByText('Reading')).not.toBeInTheDocument()
  expect(expand()).toBeInTheDocument()
})

test.each([
  ['title', 'Note 1', 'scrollWidth'],
  ['text', 'Text of note 1', 'scrollHeight'],
  ['tag', 'Exam', 'scrollWidth'],
])('Expand appears when the %s does not fit on the card', (_, text, size) => {
  cutOff(text, size)
  show({ tags: tags('Exam') })

  expect(expand()).toBeInTheDocument()
})

test('Expand follows the width of the card', () => {
  let resize
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        resize = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  show()
  expect(expand()).not.toBeInTheDocument()

  cutOff('Text of note 1', 'scrollHeight')
  resize()
  expect(expand()).toBeInTheDocument()

  vi.restoreAllMocks()
  resize()
  expect(expand()).not.toBeInTheDocument()
})
