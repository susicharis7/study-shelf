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

test('a swipe can not move the page behind a window', () => {
  const { unmount } = open()

  expect(swipe('The page')).toBe(false)
  expect(swipe('Short')).toBe(false)

  unmount()
  render(<p>The page</p>)
  expect(swipe('The page')).toBe(true)
})

test('long text in a window still scrolls, and two fingers still zoom', () => {
  open()
  const long = screen.getByTestId('long')
  vi.spyOn(long, 'scrollHeight', 'get').mockReturnValue(500)
  vi.spyOn(long, 'clientHeight', 'get').mockReturnValue(100)

  expect(swipe('Long text')).toBe(true)
  expect(swipe('Short', 2)).toBe(true)
})
