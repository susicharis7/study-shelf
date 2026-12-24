import { Books } from '../bookshelf/Bookshelf'

export default function Logo() {
  return (
    <span className="flex items-end gap-2.5 text-xl font-bold tracking-tight">
      <Books count={4} scale={0.26} />
      Study Shelf
    </span>
  )
}
