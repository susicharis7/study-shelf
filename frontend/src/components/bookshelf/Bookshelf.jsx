const BOOKS = [
  { color: 'bg-book-red', width: 22, height: 92 },
  { color: 'bg-book-yellow', width: 16, height: 76 },
  { color: 'bg-book-blue', width: 28, height: 100 },
  { color: 'bg-book-green', width: 18, height: 84 },
  { color: 'bg-book-blue', width: 14, height: 70 },
  { color: 'bg-book-red', width: 26, height: 96 },
  { color: 'bg-book-green', width: 24, height: 78 },
  { color: 'bg-book-yellow', width: 20, height: 98, leaning: true },
  { color: 'bg-book-blue', width: 22, height: 88 },
  { color: 'bg-book-red', width: 15, height: 72 },
  { color: 'bg-book-green', width: 26, height: 94 },
]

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
