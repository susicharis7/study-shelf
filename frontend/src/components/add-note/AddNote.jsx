import { Plus } from 'lucide-react'
import Button from '../button/Button'
import { useWayBack } from '../note-form/wayBack'

/** Opens the form for a new note. */
export default function AddNote() {
  return (
    <Button to="/notes/new" state={useWayBack()}>
      <Plus size={20} />
      Add note
    </Button>
  )
}
