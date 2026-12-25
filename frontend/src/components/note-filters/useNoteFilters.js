import { useSearchParams } from 'react-router'
import { useShelf } from '../../stores/shelf'
import { STATUSES } from '../status-label/statuses'

export const MAX_TAGS = 20

/** The filters in the address. Values that can't be right are left out, such as a deleted tag. */
export function useNoteFilters() {
  const tags = useShelf((shelf) => shelf.tags)
  const [address, setAddress] = useSearchParams()

  const inAddress = address.get('status')
  const status = Object.hasOwn(STATUSES, inAddress) ? inAddress : undefined
  const wanted = address.getAll('tag')
  const tagIds = tags
    .map(({ id }) => id)
    .filter((id) => wanted.includes(String(id)))
    .slice(0, MAX_TAGS)

  /** Every change is a new step for the Back button. */
  function change(filters) {
    const next = new URLSearchParams()
    if (filters.status) next.set('status', filters.status)
    filters.tagIds.forEach((id) => next.append('tag', id))
    if (next.toString() !== address.toString()) setAddress(next)
  }

  return {
    status,
    tagIds,
    filtered: Boolean(status) || tagIds.length > 0,
    setStatus: (value) => change({ status: value, tagIds }),
    setTagIds: (value) => change({ status, tagIds: value }),
    clear: () => change({ tagIds: [] }),
  }
}
