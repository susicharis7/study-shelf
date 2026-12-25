import Button from '../button/Button'
import Window from '../window/Window'

/** Asks before unsaved changes are thrown away. */
export default function DiscardWindow({ onDiscard, onClose }) {
  return (
    <Window title="Throw your changes away?" onClose={onClose}>
      <p>They are not saved yet. This can&apos;t be undone.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2.5">
        <Button look="quiet" onClick={onClose}>
          Keep writing
        </Button>
        <Button onClick={onDiscard}>Throw away</Button>
      </div>
    </Window>
  )
}
