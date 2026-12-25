import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import ReviewDate from '../ReviewDate'

const shown = (date) => {
  cleanup()
  render(<ReviewDate date={date} />)
  return screen.getByRole('time').textContent
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

test('shows the year only when it is not this year', () => {
  vi.setSystemTime(new Date('2026-12-25T12:00:00'))

  expect(shown('2026-12-26')).toBe('26 Dec')
  expect(shown('2027-01-03')).toBe('3 Jan 2027')
  expect(shown('2025-12-26')).toBe('26 Dec 2025')
})

test.each(['America/Los_Angeles', 'UTC', 'Pacific/Kiritimati'])(
  'the day stays the same in %s',
  (zone) => {
    vi.stubEnv('TZ', zone)
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'))

    expect(shown('2026-12-01')).toBe('1 Dec')
    expect(shown('2026-01-01')).toBe('1 Jan')
  },
)
