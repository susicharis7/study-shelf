import { UNREACHABLE } from '../../services/api'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'

/** What a page shows until the courses and tags are there. */
export default function ShelfStatus() {
  const status = useShelf((shelf) => shelf.status)
  const load = useShelf((shelf) => shelf.load)

  if (status === 'loading') return <p className="text-muted">Loading your shelf…</p>

  return (
    <div role="alert" className="grid justify-items-start gap-4">
      <p>{UNREACHABLE}</p>
      <Button onClick={load}>Try again</Button>
    </div>
  )
}
