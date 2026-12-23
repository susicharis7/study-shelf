import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from './App'

function answerWith(status, body) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

test('shows a loading message while it waits for the API', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<App />)

  expect(screen.getByRole('status')).toHaveTextContent('Checking the connection…')
})

test('says when the API and database are connected', async () => {
  const fetchMock = answerWith(200, { status: 'ok', database: 'ok' })
  render(<App />)

  expect(await screen.findByText('The API and database are connected.')).toBeInTheDocument()
  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/health')
})

test('says when the API cannot reach the database', async () => {
  answerWith(503, { status: 'error', database: 'unavailable' })
  render(<App />)

  expect(
    await screen.findByText("The API is running, but it can't reach the database."),
  ).toBeInTheDocument()
})

test('says when the API does not answer', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  render(<App />)

  expect(await screen.findByText("Can't reach the API.")).toBeInTheDocument()
})
