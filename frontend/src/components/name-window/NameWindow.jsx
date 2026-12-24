import { useEffect, useRef, useState } from 'react'
import { UNREACHABLE } from '../../services/api'
import Button from '../button/Button'
import Field from '../field/Field'
import Window from '../window/Window'

/** The API cleans a name the same way. */
const clean = (name) => name.trim().split(/\s+/).join(' ')

function explain(error, item) {
  if (error.status === 409) return `You already have a ${item} with this name`
  if (error.status === 422) return "This name has characters that can't be used"
  if (error.status === 404) return `This ${item} doesn't exist anymore`
  return UNREACHABLE
}

/** Asks for the name of a new or existing course or tag. `item` is "course" or "tag". */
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

    const typed = clean(input.current.value)
    // Counts an emoji as one character, like the API.
    const length = [...typed].length
    if (length === 0) return setError({ text: 'Enter a name' })
    if (length > maxLength) {
      return setError({ text: `Use at most ${maxLength} characters. This name has ${length}.` })
    }

    setBusy(true)
    setError()
    try {
      await onSave(typed)
    } catch (problem) {
      setError({ text: explain(problem, item) })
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
