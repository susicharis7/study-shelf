import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Field from './Field'

test('connects the label and the hint to the input', () => {
  render(<Field label="Password" hint="Use at least 12 characters." />)

  const input = screen.getByLabelText('Password')
  expect(input).toHaveAccessibleDescription('Use at least 12 characters.')
  expect(input).toBeValid()
})

test('marks the input as wrong and reads out the error', () => {
  render(<Field label="Password" hint="Use at least 12 characters." error="Too short." />)

  const input = screen.getByLabelText('Password')
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('Too short. Use at least 12 characters.')
})
