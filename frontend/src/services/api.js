const API_URL = import.meta.env.VITE_API_URL
const TIMEOUT_MS = 10_000

/** Returns true when the database works and false when it does not. Throws when the API does not answer. */
export async function isDatabaseConnected() {
  const response = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  const { database } = await response.json()

  if (database === 'ok') return true
  if (database === 'unavailable') return false
  throw new Error('Unexpected answer from the API')
}
