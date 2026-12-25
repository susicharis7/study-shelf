import { Tag } from 'lucide-react'

/** A long name is cut off when there is no room for it, except when it is shown `whole`. */
export default function TagLabel({ name, whole }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted">
      <Tag size={15} className="flex-none" />
      <span data-can-be-cut className={whole ? 'wrap-anywhere' : 'truncate'}>
        {name}
      </span>
    </span>
  )
}
