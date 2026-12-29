import { BOOKS } from './books'

// `after:` draws the light stripe on the spine.
const BOOK =
  'relative rounded-t-[3px] after:absolute after:inset-x-0 after:top-[14%] after:h-[6%] after:bg-white/55'

/** The drawn books. They are decoration, so screen readers skip them. */
export function Books({ count = BOOKS.length, scale = 1 }) {
  return (
    <span className="flex items-end gap-[3px]" aria-hidden="true">
      {BOOKS.slice(0, count).map(({ color, width, height, leaning }, index) => (
        <span
          key={index}
          className={`${BOOK} ${color} ${leaning ? 'mr-4 origin-bottom-left -rotate-9' : ''}`}
          style={{ width: width * scale, height: height * scale }}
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
