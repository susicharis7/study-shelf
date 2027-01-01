import { BOOKS } from './books'

// `after:` draws the light stripe on the spine.
const BOOK =
  'relative rounded-t-[3px] after:absolute after:inset-x-0 after:top-[14%] after:h-[6%] after:bg-white/55'

/** The drawn books. They are decoration, so screen readers skip them. */
function Books() {
  return (
    <span className="flex items-end gap-[3px]" aria-hidden="true">
      {BOOKS.map(({ color, width, height, leaning }, index) => (
        <span
          key={index}
          className={`${BOOK} ${color} ${leaning ? 'mr-4 origin-bottom-left -rotate-9' : ''}`}
          style={{ width, height }}
        />
      ))}
    </span>
  )
}

export default function Bookshelf() {
  return (
    <div className="flex justify-center rounded-b-[3px] border-b-10 border-wood">
      <Books />
    </div>
  )
}
