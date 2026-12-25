import { useId } from 'react'
import { MAX_TAGS, useShelf } from '../../stores/shelf'
import Chip from '../chip/Chip'
import { STATUSES } from '../status-label/statuses'
import TagChips from '../tag-chips/TagChips'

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

/** `ref` is the first filter, where the keyboard continues when another button disappears. */
export default function NoteFilters({ ref, filters }) {
  const { status, tagIds, setStatus, setTagIds } = filters
  const tags = useShelf((shelf) => shelf.tags)

  return (
    <div className="mb-1">
      <Row name="Status">
        <Chip ref={ref} name="All" aria-pressed={!status} onClick={() => setStatus()} />
        {Object.entries(STATUSES).map(([value, { name, Icon }]) => (
          <Chip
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
          <TagChips
            tags={tags}
            chosenIds={tagIds}
            onChange={setTagIds}
            onGone={() => ref.current.focus()}
          />
        </Row>
      )}
      {tagIds.length === MAX_TAGS && (
        <p className="text-muted">You can choose at most {MAX_TAGS} tags.</p>
      )}
    </div>
  )
}
