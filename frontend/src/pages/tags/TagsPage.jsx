import { Pencil, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import Button from '../../components/button/Button'
import DeleteWindow from '../../components/delete-window/DeleteWindow'
import IconButton from '../../components/icon-button/IconButton'
import Message from '../../components/message/Message'
import NameWindow from '../../components/name-window/NameWindow'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { TAG_NAME_LENGTH, useShelf } from '../../stores/shelf'

const count = ({ note_count: notes }) => `${notes} ${notes === 1 ? 'note' : 'notes'}`
const LINK = 'inline-flex min-h-11 items-center underline hover:text-ink'

function TagList({ tags, onRename, onDelete }) {
  return (
    <ul className="max-w-180 rounded-lg bg-white shadow-md shadow-wood/10">
      {tags.map((tag) => (
        <li
          key={tag.id}
          className="flex items-center gap-2 border-b border-sand py-1.5 pr-2 pl-4 last:border-transparent"
        >
          <span
            title={tag.name}
            className="line-clamp-2 min-w-0 flex-1 leading-tight font-semibold wrap-anywhere"
          >
            {tag.name}
          </span>
          <span className="flex-none px-1.5 text-muted">
            {tag.note_count === 0 ? (
              '0 notes'
            ) : (
              <Link to={`/?tag=${tag.id}`} aria-label={`${count(tag)} with ${tag.name}`} className={LINK}>
                {count(tag)}
              </Link>
            )}
          </span>
          <IconButton label={`Rename ${tag.name}`} onClick={() => onRename(tag)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton
            label={`Delete ${tag.name}`}
            className="text-red"
            onClick={() => onDelete(tag)}
          >
            <Trash size={20} />
          </IconButton>
        </li>
      ))}
    </ul>
  )
}

function whatHappens(count) {
  if (count === 0) return 'No note uses it.'
  if (count === 1) return 'It is removed from 1 note. The note stays.'
  return `It is removed from ${count} notes. The notes stay.`
}

export default function TagsPage() {
  const status = useShelf((shelf) => shelf.status)
  const tags = useShelf((shelf) => shelf.tags)
  const { createTag, renameTag, deleteTag } = useShelf.getState()
  // The open window: `{ type: 'add' }`, or `rename` or `delete` with its tag.
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)
  const closeAfter = (change) => async (name) => {
    await change(name)
    close()
  }

  if (status !== 'ready') {
    return (
      <>
        <PageHeader title="Tags" />
        <ShelfStatus />
      </>
    )
  }

  const addButton = (
    <Button onClick={() => setOpen({ type: 'add' })}>
      <Plus size={20} />
      Add tag
    </Button>
  )
  // The list can change while the window is open. A deleted tag keeps its last values.
  const tag = tags.find(({ id }) => id === open?.tag?.id) ?? open?.tag

  return (
    <>
      <PageHeader title="Tags" action={tags.length > 0 && addButton} />
      {tags.length === 0 ? (
        <Message
          title="No tags yet"
          text="Tags group notes from different courses, for example everything for an exam."
        >
          {addButton}
        </Message>
      ) : (
        <TagList
          tags={tags}
          onRename={(one) => setOpen({ type: 'rename', tag: one })}
          onDelete={(one) => setOpen({ type: 'delete', tag: one })}
        />
      )}
      {open?.type === 'add' && (
        <NameWindow
          item="tag"
          maxLength={TAG_NAME_LENGTH}
          onSave={closeAfter(createTag)}
          onClose={close}
        />
      )}
      {open?.type === 'rename' && (
        <NameWindow
          item="tag"
          name={tag.name}
          maxLength={TAG_NAME_LENGTH}
          onSave={closeAfter((name) => renameTag(tag.id, name))}
          onClose={close}
        />
      )}
      {open?.type === 'delete' && (
        <DeleteWindow
          name={tag.name}
          button="Delete tag"
          onDelete={closeAfter(() => deleteTag(tag.id))}
          onClose={close}
        >
          {whatHappens(tag.note_count)}
        </DeleteWindow>
      )}
    </>
  )
}
