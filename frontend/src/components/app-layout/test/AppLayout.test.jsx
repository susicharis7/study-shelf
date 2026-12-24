import { act, fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { answers, notesPage, openApp, resetApi, USER } from '../../../test/fakeApi'

let screenBecomesWide

const menuButton = () => screen.getByLabelText('Open menu')

beforeEach(async () => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER] })
  // jsdom has no screen width, so the test decides when it changes.
  vi.stubGlobal('matchMedia', () => ({
    addEventListener: (_, listener) => (screenBecomesWide = listener),
    removeEventListener: () => {},
  }))
  openApp('/')
  await notesPage()
  fireEvent.click(menuButton())
})

test('opening the menu moves the keyboard into it and blocks the page', () => {
  expect(menuButton()).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByLabelText('Close menu')).toHaveFocus()
  expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert')
})

test.each([
  ['its button', () => fireEvent.click(screen.getByLabelText('Close menu'))],
  ['a click outside it', () => fireEvent.click(screen.getByTestId('outside-menu'))],
  ['Esc', () => fireEvent.keyDown(document.activeElement, { key: 'Escape' })],
  ['a click on a link', () => fireEvent.click(screen.getByRole('link', { name: 'All notes' }))],
  ['a screen that becomes wide', () => act(() => screenBecomesWide())],
])('%s closes the menu and returns to the page', (_, close) => {
  close()

  expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  expect(menuButton()).toHaveFocus()
  expect(screen.getByRole('main')).not.toHaveAttribute('inert')
  // `invisible` keeps the keyboard out of the closed menu.
  expect(screen.getByRole('complementary')).toHaveClass('invisible')
})
