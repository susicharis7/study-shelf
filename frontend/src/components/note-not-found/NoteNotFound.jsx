import { Link } from 'react-router'
import Message from '../message/Message'

/** What a page shows for a note that was deleted or belongs to someone else. */
export default function NoteNotFound() {
  return (
    <Message title="This note doesn't exist anymore" text="It may have been deleted.">
      <Link to="/" className="font-semibold text-red underline">
        All notes
      </Link>
    </Message>
  )
}
