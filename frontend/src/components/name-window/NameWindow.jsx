import { useEffect, useRef, useState } from 'react'
import { cleanName, explainName, tooLong } from '../../services/names'
import { startAttempt } from '../../stores/messages'
import Button from '../button/Button'
import Field from '../field/Field'
import Window from '../window/Window'

/** Asks for the name of a new or existing `item`: a "course", "tag" or "key". */
export default function NameWindow({ item, name = '', maxLength, onSave, onClose }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState()

  useEffect(() => {
    if (error) input.current.focus()
  }, [error])

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const typed = cleanName(input.current.value)
    const problem = typed ? tooLong(typed, maxLength) : 'Enter a name'
    if (problem) return setError({ text: problem })

    setBusy(true)
    setError()
    const showError = startAttempt()
    try {
      await onSave(typed)
    } catch (refused) {
      const reason = explainName(refused, item)
      if (reason) setError({ text: reason })
      else showError(refused)
      setBusy(false)
    }
  }

  return (
    <Window title={`${name ? 'Rename' : 'Add'} ${item}`} busy={busy} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field
          ref={input}
          label="Name"
          defaultValue={name}
          autoComplete="off"
          error={error?.text}
          onFocus={(event) => event.target.select()}
        />
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Button look="quiet" aria-disabled={busy} onClick={() => !busy && onClose()}>
            Cancel
          </Button>
          <Button type="submit" aria-disabled={busy}>
            {busy ? 'Saving…' : name ? 'Save name' : `Add ${item}`}
          </Button>
        </div>
      </form>
    </Window>
  )
}
