import { Tag, X } from 'lucide-react'
import { useState } from 'react'
import { MAX_TAGS } from '../../stores/shelf'
import Chip from '../chip/Chip'

const AT_FIRST = 10

/** The chosen tags and the first others, 10 in total, in their own order. */
function firstOf(tags, chosenIds) {
  const isChosen = ({ id }) => chosenIds.includes(id)
  const room = Math.max(AT_FIRST - chosenIds.length, 0)
  const others = tags.filter((tag) => !isChosen(tag)).slice(0, room)
  return tags.filter((tag) => isChosen(tag) || others.includes(tag))
}

/**
 * Buttons to choose tags. **More** shows all of them. `onChange` gets the new list of IDs.
 * `onGone` runs when the clicked button disappears, so the keyboard can continue elsewhere.
 */
export default function TagChips({ tags, chosenIds, onChange, onGone }) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? tags : firstOf(tags, chosenIds)
  const full = chosenIds.length >= MAX_TAGS

  function toggle(tag, chosen) {
    if (!chosen) {
      if (!full) onChange([...chosenIds, tag.id])
      return
    }
    const left = chosenIds.filter((id) => id !== tag.id)
    if (!showAll && !firstOf(tags, left).includes(tag)) onGone()
    onChange(left)
  }

  return (
    <>
      {shown.map((tag) => {
        const chosen = chosenIds.includes(tag.id)
        return (
          <Chip
            key={tag.id}
            Icon={chosen ? X : Tag}
            name={tag.name}
            aria-pressed={chosen}
            aria-disabled={full && !chosen}
            onClick={() => toggle(tag, chosen)}
          />
        )
      })}
      {(showAll || shown.length < tags.length) && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
          className="min-h-11 flex-none cursor-pointer px-2 text-[0.9375rem] font-semibold underline"
        >
          {showAll ? 'Fewer' : 'More'}
        </button>
      )}
    </>
  )
}
