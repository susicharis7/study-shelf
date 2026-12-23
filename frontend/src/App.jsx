import { useEffect, useState } from 'react'
import { isDatabaseConnected } from './services/api'

const MESSAGES = {
  checking: 'Checking the connection…',
  connected: 'The API and database are connected.',
  databaseDown: "The API is running, but it can't reach the database.",
  apiDown: "Can't reach the API.",
}

export default function App() {
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    let active = true

    isDatabaseConnected()
      .then((connected) => (connected ? 'connected' : 'databaseDown'))
      .catch(() => 'apiDown')
      .then((result) => {
        if (active) setStatus(result)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <main>
      <h1>Study Shelf</h1>
      <p role="status">{MESSAGES[status]}</p>
    </main>
  )
}
