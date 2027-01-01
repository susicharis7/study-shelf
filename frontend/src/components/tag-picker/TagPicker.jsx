import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { cleanName, explainName, tooLong } from '../../services/names'
import { startAttempt } from '../../stores/messages'
import { MAX_TAGS, TAG_NAME_LENGTH, useShelf } from '../../stores/shelf'
import Chip from '../chip/Chip'
import Labelled from '../field/Labelled'
import TagChips from '../tag-chips/TagChips'

/**
 * Chooses the tags of a note, and creates new ones. `text` is what is typed in the field.
 * `onChange` gets the new IDs, or a function that makes them from the current ones.
 */
export default function TagPicker({ label, chosenIds, text, error, onChange, onText }) {
  const tags = useShelf((shelf) => shelf.tags)
  const createTag = useShelf((shelf) => shelf.createTag)
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState()

  const name = cleanName(text)
  const typed = name.toLowerCase()
  const isChosen = ({ id }) => chosenIds.includes(id)
  const matching = tags.filter((tag) => isChosen(tag) || tag.name.toLowerCase().includes(typed))
  const same = tags.find((tag) => tag.name.toLowerCase() === typed)
  const full = chosenIds.length >= MAX_TAGS
  const nameTooLong = tooLong(name, TAG_NAME_LENGTH)
  const canCreate = name && !same && !full && !nameTooLong

  /** Empties the field for the next tag. */
  function change(ids) {
    setRefused()
    onChange(ids)
    if (!text) return
    onText('')
    input.current?.focus()
  }

  async function create() {
    if (busy) return
    setBusy(true)
    setRefused()
    const showError = startAttempt()
    try {
      const tag = await createTag(name)
      // The other tags can have changed while this one was saved.
      if (tag) change((ids) => [...ids, tag.id])
    } catch (problem) {
      const reason = explainName(problem, 'tag')
      if (reason) setRefused(reason)
      else showError(problem)
    } finally {
      setBusy(false)
    }
  }

  function handleEnter(event) {
    if (event.key !== 'Enter') return
    // Enter would save the whole note.
    event.preventDefault()
    if (canCreate) create()
    else if (same && (isChosen(same) || !full)) change(isChosen(same) ? chosenIds : [...chosenIds, same.id])
  }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      <Labelled
        label={label}
        error={nameTooLong || refused || error}
        hint={full && `You can choose at most ${MAX_TAGS} tags.`}
      >
        {({ className, ...field }) => (
          <input
            ref={input}
            className={`${className} min-h-11`}
            placeholder="Find or create a tag"
            autoComplete="off"
            value={text}
            readOnly={busy}
            onChange={(event) => {
              setRefused()
              onText(event.target.value)
            }}
            onKeyDown={handleEnter}
            {...field}
          />
        )}
      </Labelled>
      <div role="group" aria-label="Tags" className="flex flex-wrap gap-2 empty:hidden">
        <TagChips
          tags={matching}
          chosenIds={chosenIds}
          onChange={change}
          onGone={() => input.current.focus()}
        />
        {canCreate && (
          <Chip
            dashed
            Icon={Plus}
            name={busy ? 'Creating…' : `Create “${name}”`}
            aria-disabled={busy}
            onClick={create}
          />
        )}
      </div>
    </div>
  )
}
