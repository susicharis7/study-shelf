import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Window from '../Window'

function open() {
  return render(
    <>
      <p>The page</p>
      <Window title="Add course">
        <p>Short</p>
        <div data-testid="long" style={{ overflowY: 'auto' }}>
          <p>Long text</p>
        </div>
      </Window>
    </>,
  )
}

/** Moves the fingers over the text. Returns whether the page may scroll. */
function swipe(text, fingers = 1) {
  const element = screen.getByText(text)
  const touches = Array.from({ length: fingers }, () => ({ target: element }))
  const event = createEvent.touchMove(element, { touches, cancelable: true })
  fireEvent(element, event)
  return !event.defaultPrevented
}

/** Makes the text longer than its place. */
function overflow(element) {
  vi.spyOn(element, 'scrollHeight', 'get').mockReturnValue(500)
  vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(100)
}

test('a swipe can not move the page behind a window', () => {
  const { unmount } = open()
  // Browsers let a window scroll, which means nothing while all of it fits.
  screen.getByRole('dialog').style.overflowY = 'auto'

  expect(swipe('The page')).toBe(false)
  expect(swipe('Short')).toBe(false)

  unmount()
  render(<p>The page</p>)
  expect(swipe('The page')).toBe(true)
})

test('the mouse wheel can not move it either, but still zooms', () => {
  open()
  // `fireEvent` returns false when the page may not move.
  expect(fireEvent.wheel(screen.getByText('The page'))).toBe(false)
  expect(fireEvent.wheel(screen.getByText('The page'), { ctrlKey: true })).toBe(true)
})

test('long text in a window still scrolls, and two fingers still zoom', () => {
  open()
  overflow(screen.getByTestId('long'))

  expect(swipe('Long text')).toBe(true)
  expect(swipe('Short', 2)).toBe(true)
})

test('only text that can scroll does, and never outside the window', () => {
  render(
    <div data-testid="outside" style={{ overflowY: 'auto' }}>
      <p>The page</p>
      <Window title="Add course">
        <p data-testid="cut">Cut off</p>
      </Window>
    </div>,
  )
  overflow(screen.getByTestId('outside'))
  overflow(screen.getByTestId('cut'))

  expect(swipe('The page')).toBe(false)
  expect(swipe('Cut off')).toBe(false)
})
