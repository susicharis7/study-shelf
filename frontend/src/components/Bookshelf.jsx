import './Bookshelf.css'

const BOOKS = [
  { color: 'red', width: 22, height: 92 },
  { color: 'yellow', width: 16, height: 76 },
  { color: 'blue', width: 28, height: 100 },
  { color: 'green', width: 18, height: 84 },
  { color: 'blue', width: 14, height: 70 },
  { color: 'red', width: 26, height: 96 },
  { color: 'green', width: 24, height: 78 },
  { color: 'yellow', width: 20, height: 98, leaning: true },
  { color: 'blue', width: 22, height: 88 },
  { color: 'red', width: 15, height: 72 },
  { color: 'green', width: 26, height: 94 },
]

/** The drawn books. They are decoration, so screen readers skip them. */
export function Books({ count = BOOKS.length, scale = 1 }) {
  return (
    <span className="books" aria-hidden="true">
      {BOOKS.slice(0, count).map(({ color, width, height, leaning }, index) => (
        <span
          key={index}
          className={leaning ? 'book book-leaning' : 'book'}
          style={{
            width: width * scale,
            height: height * scale,
            background: `var(--book-${color})`,
          }}
        />
      ))}
    </span>
  )
}

export default function Bookshelf() {
  return (
    <div className="bookshelf">
      <Books />
    </div>
  )
}
