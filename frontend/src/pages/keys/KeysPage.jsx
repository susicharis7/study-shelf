import { Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/button/Button'
import DeleteWindow from '../../components/delete-window/DeleteWindow'
import IconButton from '../../components/icon-button/IconButton'
import Message from '../../components/message/Message'
import NameWindow from '../../components/name-window/NameWindow'
import NewKeyWindow from '../../components/new-key-window/NewKeyWindow'
import PageHeader from '../../components/page-header/PageHeader'
import { UNREACHABLE } from '../../services/api'
import { toDay, writeDay } from '../../services/days'
import { quote } from '../../services/names'
import { rememberUser } from '../../stores/login'
import { showSuccess } from '../../stores/messages'
import { useKeys } from './useKeys'

const KEY_NAME_LENGTH = 50
const WHAT_FOR =
  "With a key, an AI agent such as Claude Code can read your notes and add new ones. It can't change or delete anything."

/** The day on the student's own clock, for example "27 December 2026". */
const dayOf = (time) => writeDay(toDay(new Date(time)), { month: 'long', year: 'numeric' })

function KeyList({ keys, onRemove }) {
  return (
    <ul className="max-w-180 rounded-lg bg-white shadow-md shadow-wood/10">
      {keys.map((key) => (
        <li
          key={key.id}
          className="flex items-center gap-2 border-b border-sand py-2.5 pr-2 pl-4 last:border-transparent"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold wrap-anywhere">{key.name}</p>
            <p className="text-sm text-muted">Created {dayOf(key.created_at)}</p>
          </div>
          <IconButton
            label={`Remove ${key.name}`}
            className="text-red"
            onClick={() => onRemove(key)}
          >
            <Trash size={20} />
          </IconButton>
        </li>
      ))}
    </ul>
  )
}

export default function KeysPage() {
  const { status, keys, tryAgain, add, remove } = useKeys()
  // The open window: `{ type: 'add' }`, `new` with the new key, or `remove` with an old one.
  // The new key is nowhere else, so it is gone when the window closes.
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)

  const addButton = (
    <Button onClick={() => setOpen({ type: 'add' })}>
      <Plus size={20} />
      Add key
    </Button>
  )

  return (
    <>
      <PageHeader title="Access keys" action={keys.length > 0 && addButton} />
      {status === 'loading' && <p className="text-muted">Loading your keys…</p>}
      {status === 'failed' && (
        <div role="alert" className="grid justify-items-start gap-4">
          <p>{UNREACHABLE}</p>
          <Button onClick={tryAgain}>Try again</Button>
        </div>
      )}
      {status === 'ready' && keys.length === 0 && (
        <Message title="No access keys yet" text={WHAT_FOR}>
          {addButton}
        </Message>
      )}
      {keys.length > 0 && (
        <>
          <p className="mb-4.5 max-w-180 text-muted">{WHAT_FOR} Remove a key you no longer use.</p>
          <KeyList keys={keys} onRemove={(key) => setOpen({ type: 'remove', key })} />
        </>
      )}
      {open?.type === 'add' && (
        <NameWindow
          item="key"
          maxLength={KEY_NAME_LENGTH}
          onSave={async (name) => setOpen({ type: 'new', newKey: await add(name) })}
          onClose={close}
        />
      )}
      {open?.type === 'new' && <NewKeyWindow newKey={open.newKey} onClose={close} />}
      {open?.type === 'remove' && (
        <DeleteWindow
          verb="Remove"
          name={open.key.name}
          button="Remove key"
          onDelete={async () => {
            const sameUser = rememberUser()
            await remove(open.key.id)
            if (sameUser()) showSuccess(`Access key ${quote(open.key.name)} removed`)
            close()
          }}
          onClose={close}
        >
          The agent that uses this key loses access at once.
        </DeleteWindow>
      )}
    </>
  )
}
