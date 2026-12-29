import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { click, pressEsc } from '../../../test/fakeApi'
import NewKeyWindow from '../NewKeyWindow'

const KEY = 'shelf_EXAMPLE-not-a-real-key'
const COMMAND = `claude mcp add --scope user --transport http study-shelf http://api.test/mcp --header "Authorization: Bearer ${KEY}"`

let writeText
let onClose

beforeEach(() => {
  writeText = vi.fn(async () => {})
  onClose = vi.fn()
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<NewKeyWindow newKey={KEY} onClose={onClose} />)
})

test('shows the key and the complete command, and starts on Copy', () => {
  expect(screen.getByRole('dialog', { name: 'Your new key' })).toHaveTextContent('Copy it now.')
  expect(screen.getByText(KEY)).toBeInTheDocument()
  expect(screen.getByText(COMMAND)).toBeInTheDocument()
  expect(screen.getByText(/Never paste a key into a chat/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy key' })).toHaveFocus()
})

test('each button copies its text, and only the last one says so', async () => {
  click('button', 'Copy key')
  expect(await screen.findByRole('button', { name: 'Copied key' })).toHaveTextContent('Copied')
  expect(writeText).toHaveBeenLastCalledWith(KEY)
  expect(screen.getByRole('status')).toHaveTextContent('The key is copied')

  click('button', 'Copy command')
  expect(await screen.findByRole('button', { name: 'Copied command' })).toBeInTheDocument()
  expect(writeText).toHaveBeenLastCalledWith(COMMAND)
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeInTheDocument()
})

test('when the browser can not copy, the text is selected, and the student can try again', async () => {
  writeText.mockRejectedValueOnce(new DOMException('No permission', 'NotAllowedError'))
  click('button', 'Copy key')
  expect(await screen.findByRole('alert')).toHaveTextContent("Your browser didn't copy it")
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeInTheDocument()
  expect(window.getSelection().toString()).toBe(KEY)

  click('button', 'Copy key')
  await screen.findByRole('button', { name: 'Copied key' })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a browser without a clipboard says so too', async () => {
  vi.stubGlobal('navigator', {})
  click('button', 'Copy command')

  expect(await screen.findByRole('alert')).toHaveTextContent("Your browser didn't copy it")
})

test('the browser asks before a reload, until the window is closed', () => {
  const reload = () => fireEvent(window, new Event('beforeunload', { cancelable: true }))
  // `false` means that the browser asks first.
  expect(reload()).toBe(false)

  cleanup()
  expect(reload()).toBe(true)
})

test('only Done closes the window', () => {
  pressEsc()
  // `false` means that the browser may not react to it, however often it is pressed.
  expect(fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })).toBe(false)
  fireEvent.click(screen.getByRole('dialog'))
  expect(onClose).not.toHaveBeenCalled()

  click('button', 'Done')
  expect(onClose).toHaveBeenCalledOnce()
})
