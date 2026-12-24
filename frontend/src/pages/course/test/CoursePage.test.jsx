import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { answers, COURSES, notesPage, openApp, resetApi, USER } from '../../../test/fakeApi'

beforeEach(() => {
  resetApi()
  answers({ 'GET /auth/me': [200, USER], 'GET /courses': [200, COURSES] })
})

test('shows the name of the course', async () => {
  openApp('/courses/12')

  expect(await screen.findByRole('heading', { name: 'Networks' })).toBeInTheDocument()
})

test.each(['99', 'abc', '05'])('the unknown course %s shows a way back', async (id) => {
  openApp(`/courses/${id}`)
  expect(await screen.findByText("This course doesn't exist")).toBeInTheDocument()

  fireEvent.click(screen.getByRole('main').querySelector('a'))

  expect(await notesPage()).toBeInTheDocument()
})

test('without an answer, the page shows an error and not a missing course', async () => {
  answers({ 'GET /courses': undefined })
  openApp('/courses/5')

  expect(await screen.findByRole('alert')).toHaveTextContent("Study Shelf isn't answering")
  expect(screen.queryByText("This course doesn't exist")).not.toBeInTheDocument()

  answers({ 'GET /courses': [200, COURSES] })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Databases' })).toBeInTheDocument()
})
