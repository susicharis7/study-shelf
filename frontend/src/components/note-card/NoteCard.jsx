import { Maximize2, Pencil } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import Button from '../button/Button'
import IconButton from '../icon-button/IconButton'
import { useWayBack } from '../note-form/wayBack'
import ReviewDate from '../review-date/ReviewDate'
import StatusLabel from '../status-label/StatusLabel'
import TagLabel from '../tag-label/TagLabel'

const SHOWN_TAGS = 2

const isCut = (element) =>
  element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight + 1

/** A note as a book with its course on the spine. `course` is undefined if another tab deleted it. */
export default function NoteCard({ note, course, onExpand }) {
  const card = useRef(null)
  const expand = useRef(null)
  const wayBack = useWayBack()
  const { id, title, preview, has_more: hasMore, status, review_due_date: date, tags } = note
  const shown = tags.slice(0, SHOWN_TAGS)
  const hidden = tags.length - shown.length

  useLayoutEffect(() => {
    /** Shows **Expand** only when something is cut off, which depends on the width of the card. */
    function measure() {
      // Without the button, so its own size does not count.
      expand.current.hidden = true
      const parts = [...card.current.querySelectorAll('[data-can-be-cut]')]
      expand.current.hidden = !(hasMore || hidden > 0 || parts.some(isCut))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [note, hasMore, hidden])

  return (
    <li ref={card} tabIndex={-1} className="flex h-68 min-w-0 rounded-lg shadow-md shadow-wood/10">
      {/* The text runs upwards, so `px` is the space above and below it. */}
      <span
        className={`w-8.5 flex-none rotate-180 truncate rounded-r-lg px-3 py-1.75 text-right text-[0.8125rem] leading-5 font-semibold text-white [writing-mode:vertical-rl] ${course?.color ?? 'bg-muted'}`}
      >
        {course?.name}
      </span>
      <div className="flex min-w-0 flex-1 flex-col rounded-r-lg bg-white py-2 pr-2 pl-4">
        <div className="flex flex-none">
          <h2
            title={title}
            data-can-be-cut
            className="min-w-0 flex-1 truncate text-lg leading-11 font-bold"
          >
            {title}
          </h2>
          <IconButton label={`Edit ${title}`} to={`/notes/${id}/edit`} state={wayBack}>
            <Pencil size={20} />
          </IconButton>
        </div>
        <p data-can-be-cut className="mr-2 line-clamp-4 whitespace-pre-wrap text-muted wrap-anywhere">
          {preview.replace(/^\s*\n/, '').trimEnd()}
        </p>
        <div className="mt-auto flex items-center gap-3">
          <StatusLabel status={status} />
          {date && <ReviewDate date={date} />}
        </div>
        <div className="flex h-11 flex-none items-center gap-2.5">
          {/* Every tag gets the same room, and what a short one leaves goes to the long ones. */}
          <div className="grid min-w-0 flex-1 auto-cols-[minmax(0,max-content)] grid-flow-col gap-3">
            {shown.map((tag) => (
              <TagLabel key={tag.id} name={tag.name} />
            ))}
            {hidden > 0 && <span className="text-sm whitespace-nowrap text-muted">+{hidden} more</span>}
          </div>
          <Button ref={expand} hidden look="narrow" aria-label={`Expand ${title}`} onClick={onExpand}>
            <Maximize2 size={16} />
            Expand
          </Button>
        </div>
      </div>
    </li>
  )
}
