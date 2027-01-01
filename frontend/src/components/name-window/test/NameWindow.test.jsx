import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../../services/api'
import { pressEsc, saveName } from '../../../test/fakeApi'
import NameWindow from '../NameWindow'

let onSave
let onClose

const open = (props) =>
  render(<NameWindow item="course" maxLength={10} onSave={onSave} onClose={onClose} {...props} />)
const field = () => screen.getByLabelText('Name')

beforeEach(() => {
  onSave = vi.fn()
  onClose = vi.fn()
})

test('is named after what it does, and starts in the field', () => {
  open()
  expect(screen.getByRole('dialog', { name: 'Add course' })).toBeInTheDocument()
  expect(field()).toHaveFocus()
  cleanup()

  open({ name: 'Databases' })
  expect(screen.getByRole('dialog', { name: 'Rename course' })).toBeInTheDocument()
  expect(field()).toHaveValue('Databases')
})

test('saves a clean name', () => {
  open()
  saveName('  Data \t bases ')

  expect(onSave).toHaveBeenCalledExactlyOnceWith('Data bases')
})

test('counts characters like the API does', () => {
  open()
  saveName(` ${'📚'.repeat(10)} `)

  expect(onSave).toHaveBeenCalledOnce()
})

test.each([
  ['', 'Enter a name'],
  ['   ', 'Enter a name'],
  ['12345678901', 'Use at most 10 characters. This name has 11.'],
])('refuses the name "%s" without asking the API', (name, message) => {
  open()
  saveName(name)

  expect(screen.getByText(message)).toBeInTheDocument()
  expect(field()).toHaveAccessibleDescription(message)
  expect(field()).toHaveFocus()
  expect(onSave).not.toHaveBeenCalled()
})

test.each([
  [new ApiError(409, []), 'You already have a course with this name'],
  [new ApiError(422, ['name']), "This name has characters that can't be used"],
  [new ApiError(404, []), "This course doesn't exist anymore"],
  [new ApiError(500, []), "Study Shelf isn't answering. Check your connection and try again."],
  [new TypeError('Failed to fetch'), "Study Shelf isn't answering. Check your connection and try again."],
])('after "%s", the name stays and can be saved again', async (error, message) => {
  onSave.mockRejectedValueOnce(error)
  open()
  saveName('Databases')

  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(field()).toHaveValue('Databases')
  await waitFor(() => expect(field()).toHaveFocus())
  expect(onClose).not.toHaveBeenCalled()

  onSave.mockReturnValue(new Promise(() => {}))
  saveName('Data')
  expect(onSave).toHaveBeenLastCalledWith('Data')
  expect(screen.queryByText(message)).not.toBeInTheDocument()
})

test('Cancel and Esc close the window, but not while it is saving', () => {
  onSave.mockReturnValue(new Promise(() => {}))
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  pressEsc()
  expect(onClose).toHaveBeenCalledTimes(2)
  expect(fireEvent.keyDown(field(), { key: 'Escape' })).toBe(true)

  saveName('Databases')
  saveName('Databases')
  // `false` means that the browser may not react to it, however often it is pressed.
  expect(fireEvent.keyDown(field(), { key: 'Escape' })).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  pressEsc()

  expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument()
  expect(onSave).toHaveBeenCalledOnce()
  expect(onClose).toHaveBeenCalledTimes(2)
})
