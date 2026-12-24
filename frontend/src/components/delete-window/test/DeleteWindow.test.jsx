import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { pressEsc } from '../../../test/fakeApi'
import DeleteWindow from '../DeleteWindow'

let onDelete
let onClose

const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  onDelete = vi.fn()
  onClose = vi.fn()
  render(
    <DeleteWindow name="Exam" button="Delete tag" onDelete={onDelete} onClose={onClose}>
      The notes stay.
    </DeleteWindow>,
  )
})

test('says what is deleted, and starts on Cancel', () => {
  expect(screen.getByRole('dialog', { name: 'Delete “Exam”?' })).toHaveTextContent('The notes stay.')
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

  press('Cancel')
  expect(onClose).toHaveBeenCalledOnce()
  expect(onDelete).not.toHaveBeenCalled()
})

test('deletes only once, and can not be closed until the answer arrives', () => {
  onDelete.mockReturnValue(new Promise(() => {}))
  press('Delete tag')
  press('Deleting…')
  press('Cancel')
  pressEsc()

  expect(onDelete).toHaveBeenCalledOnce()
  expect(onClose).not.toHaveBeenCalled()
})

test('shows an error and can try again', async () => {
  onDelete.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  press('Delete tag')

  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  onDelete.mockReturnValue(new Promise(() => {}))
  press('Delete tag')
  expect(onDelete).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
