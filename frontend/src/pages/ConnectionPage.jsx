import Button from '../components/Button'
import NarrowPage from '../components/NarrowPage'
import { UNREACHABLE } from '../services/api'
import './ConnectionPage.css'

/** Shown while the app checks the login, and when the API can't be reached. */
export default function ConnectionPage({ unreachable, onRetry }) {
  return (
    <NarrowPage>
      <h1>Study Shelf</h1>
      {unreachable ? (
        <div className="connection-error">
          <p role="alert">{UNREACHABLE}</p>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      ) : (
        <p role="status" className="muted">
          Checking your login…
        </p>
      )}
    </NarrowPage>
  )
}
