import { Tag, X } from 'lucide-react'
import { useId, useState } from 'react'
import { useShelf } from '../../stores/shelf'
import { STATUSES } from '../status-label/statuses'
import { MAX_TAGS } from './useNoteFilters'

const TAGS_AT_FIRST = 10

function Row({ name, children }) {
  const id = useId()

  return (
    <div className="mb-2.5 flex gap-3 max-md:block">
      <span id={id} className="w-13 flex-none py-2.5 text-[0.9375rem] font-semibold max-md:block">
        {name}
      </span>
      {/* On a phone, one line that scrolls. Its padding leaves room for the blue outline. */}
      <div
        role="group"
        aria-labelledby={id}
        className="flex min-w-0 flex-1 flex-wrap gap-2 max-md:-mx-4 max-md:-my-1.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4 max-md:py-1.5 max-md:[scrollbar-width:none]"
      >
        {children}
      </div>
    </div>
  )
}

/** A chosen filter only changes its colors, so nothing moves under the mouse. */
function Filter({ Icon, name, ...props }) {
  return (
    <button
      type="button"
      title={name}
      className="inline-flex min-h-11 max-w-72 flex-none cursor-pointer items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-[0.9375rem] hover:bg-sand aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
      {...props}
    >
      {Icon && <Icon size={16} className="flex-none" />}
      <span className="truncate">{name}</span>
    </button>
  )
}

/** `ref` is the first filter, where the keyboard continues when another button disappears. */
export default function NoteFilters({ ref, filters }) {
  const { status, tagIds, setStatus, setTagIds } = filters
  const tags = useShelf((shelf) => shelf.tags)
  const [showAll, setShowAll] = useState(false)

  const isChosen = ({ id }) => tagIds.includes(id)
  const others = tags.filter((tag) => !isChosen(tag))
  const first = others.slice(0, Math.max(TAGS_AT_FIRST - tagIds.length, 0))
  const shown = showAll ? tags : tags.filter((tag) => isChosen(tag) || first.includes(tag))
  const full = tagIds.length === MAX_TAGS

  function toggle(tag) {
    if (!isChosen(tag)) {
      if (!full) setTagIds([...tagIds, tag.id])
      return
    }
    // A tag that is only shown because it was chosen disappears now.
    if (!showAll && tags.indexOf(tag) >= TAGS_AT_FIRST) ref.current.focus()
    setTagIds(tagIds.filter((id) => id !== tag.id))
  }

  return (
    <div className="mb-1">
      <Row name="Status">
        <Filter ref={ref} name="All" aria-pressed={!status} onClick={() => setStatus()} />
        {Object.entries(STATUSES).map(([value, { name, Icon }]) => (
          <Filter
            key={value}
            Icon={Icon}
            name={name}
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
          />
        ))}
      </Row>
      {tags.length > 0 && (
        <Row name="Tags">
          {shown.map((tag) => (
            <Filter
              key={tag.id}
              Icon={isChosen(tag) ? X : Tag}
              name={tag.name}
              aria-pressed={isChosen(tag)}
              aria-disabled={full && !isChosen(tag)}
              onClick={() => toggle(tag)}
            />
          ))}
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
        </Row>
      )}
      {full && <p className="text-muted">You can choose at most {MAX_TAGS} tags.</p>}
    </div>
  )
}
