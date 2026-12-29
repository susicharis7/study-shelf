import { BOOKS } from '../bookshelf/books'

const GAP = 3
const LEANING_GAP = 16
const SHELF = 132
const BOARD = 8
// The first books of each shelf, so that no two shelves look the same.
const SHELVES = [
  [0, 4],
  [8, 2],
  [5, 9],
  [3, 10],
]

/** The place of every book in one tile: four shelves, each with all books twice. */
const TILE = SHELVES.flatMap((starts, shelf) => {
  let x = 0
  const bottom = (shelf + 1) * SHELF - BOARD
  return starts
    .flatMap((start) => [...BOOKS.slice(start), ...BOOKS.slice(0, start)])
    .map((book) => {
      const placed = { ...book, x, bottom }
      x += book.width + GAP + (book.leaning ? LEANING_GAP : 0)
      return placed
    })
})
const WIDTH = 2 * BOOKS.reduce((sum, { width, leaning }) => sum + width + GAP + (leaning ? LEANING_GAP : 0), 0)
const HEIGHT = SHELVES.length * SHELF

/** Invented letters, drawn in a square of 16. */
const LETTERS = [
  'M3 3v10M3 8h7M13 5v6',
  'M3 13V3h10M8 8h.01M13 9v4',
  'M8 2v5M3 12l5-5 5 5',
  'M3 3h10v5H3M8 12v1',
  'M4 3v10h8M12 4h.01',
  'M3 8h10M8 3v2M8 11v2',
  'M3 3l10 10M12 3v3M4 13v-3',
  'M4 13V6h8v7M8 2v.01',
]

/** A number up to `size` that looks random, but is the same each time the page is drawn. */
const scatter = (index, step, size) => ((index * step) % 97) * (size / 97)

/** One letter that leaves the books and disappears behind the chat. */
function Letter({ index }) {
  const [side, direction] = index % 2 ? ['left', 1] : ['right', -1]

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="absolute size-6 opacity-0 motion-safe:animate-letter"
      style={{
        // The chat is 47.5rem wide. The letters start next to it, where the books can be seen.
        [side]: `calc((50% - 23.75rem) * ${0.05 + scatter(index, 41, 0.7)})`,
        top: `${6 + scatter(index, 53, 86)}%`,
        '--letter-x': `calc(${direction} * min(16rem, 12vw))`,
        '--letter-y': `${scatter(index, 29, 12) - 8}rem`,
        animationDuration: `${6 + scatter(index, 37, 5)}s`,
        animationDelay: `${-scatter(index, 61, 11)}s`,
      }}
    >
      <path d={LETTERS[(index * 3) % LETTERS.length]} />
    </svg>
  )
}

/**
 * Shelves full of books behind the chat. Letters fly from the books to the chat, and more of them
 * while it is `busy`. It is only decoration, so screen readers skip it.
 */
export default function Library({ busy }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {/* From the bottom up, so the lowest shelf is never cut in half. */}
      <svg width="100%" height={5 * HEIGHT} className="absolute bottom-0 opacity-30">
        <pattern id="library" width={WIDTH} height={HEIGHT} patternUnits="userSpaceOnUse">
          {TILE.map(({ fill, x, bottom, width, height, leaning }, index) => (
            <g key={index} transform={leaning ? `rotate(-9 ${x} ${bottom})` : undefined}>
              <rect className={fill} x={x} y={bottom - height} width={width} height={height} rx="3" />
              <rect
                className="fill-white/55"
                x={x}
                y={bottom - height * 0.86}
                width={width}
                height={height * 0.06}
              />
            </g>
          ))}
          {SHELVES.map((_, shelf) => (
            <rect
              key={shelf}
              className="fill-wood"
              y={(shelf + 1) * SHELF - BOARD}
              width={WIDTH}
              height={BOARD}
            />
          ))}
        </pattern>
        <rect width="100%" height="100%" fill="url(#library)" />
      </svg>
      <div className="text-enchanted max-xl:hidden">
        {Array.from({ length: busy ? 48 : 14 }, (_, index) => (
          <Letter key={index} index={index + 1} />
        ))}
      </div>
    </div>
  )
}
