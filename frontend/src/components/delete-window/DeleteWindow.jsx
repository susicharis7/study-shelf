import { useState } from 'react'
import { UNREACHABLE } from '../../services/api'
import Button from '../button/Button'
import Window from '../window/Window'

/** Asks before something is deleted. `children` says what happens. `verb` can be "Remove". */
export default function DeleteWindow({ verb = 'Delete', name, button, onDelete, onClose, children }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleDelete() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await onDelete()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <Window title={`${verb} “${name}”?`} busy={busy} onClose={onClose}>
      <p>{children}</p>
      {failed && (
        <p role="alert" className="mt-3.5 font-semibold text-red">
          {UNREACHABLE}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2.5">
        <Button look="quiet" aria-disabled={busy} onClick={() => !busy && onClose()}>
          Cancel
        </Button>
        <Button aria-disabled={busy} onClick={handleDelete}>
          {busy ? `${verb.replace(/e$/, 'ing')}…` : button}
        </Button>
      </div>
    </Window>
  )
}
