import Button from '../../components/button/Button'
import NarrowPage from '../../components/narrow-page/NarrowPage'
import { UNREACHABLE } from '../../services/api'

/** Shown while the app checks the login, and when the API can't be reached. */
export default function ConnectionPage({ unreachable, onRetry }) {
  return (
    <NarrowPage title="Study Shelf">
      {unreachable ? (
        <div className="grid gap-4.5">
          <p role="alert">{UNREACHABLE}</p>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      ) : (
        <p role="status" className="text-muted">
          Checking your login…
        </p>
      )}
    </NarrowPage>
  )
}
