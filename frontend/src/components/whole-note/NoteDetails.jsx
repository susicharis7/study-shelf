import { Pencil } from 'lucide-react'
import Button from '../button/Button'
import { useWayBack } from '../note-form/wayBack'
import ReviewDate from '../review-date/ReviewDate'
import StatusLabel from '../status-label/StatusLabel'
import TagLabel from '../tag-label/TagLabel'

/** The row under the whole text of a note. */
export default function NoteDetails({ note, canEdit = true }) {
  const wayBack = useWayBack()

  return (
    <div className="flex min-h-14 flex-none flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-sand px-6 py-3">
      <StatusLabel status={note.status} />
      {note.review_due_date && <ReviewDate date={note.review_due_date} />}
      {note.tags.map(({ id, name }) => (
        <TagLabel key={id} name={name} whole />
      ))}
      {canEdit && (
        <div className="ml-auto">
          <Button look="quiet" to={`/notes/${note.id}/edit`} state={wayBack}>
            <Pencil size={20} />
            Edit
          </Button>
        </div>
      )}
    </div>
  )
}
