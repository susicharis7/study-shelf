import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MCP_URL } from '../../services/api'
import Button from '../button/Button'
import Window from '../window/Window'

const commandFor = (key) =>
  `claude mcp add --scope user --transport http study-shelf ${MCP_URL} --header "Authorization: Bearer ${key}"`

/**
 * A text with a button that copies it. `what` is the name of the text for screen readers.
 * `result` is copied, failed or undefined.
 */
function CopyText({ label, what, text, result, onResult }) {
  const code = useRef(null)
  const copied = result === 'copied'

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      onResult('copied')
    } catch {
      window.getSelection().selectAllChildren(code.current)
      onResult('failed')
    }
  }

  return (
    <div className="mt-4">
      <p className="mb-1.5 text-[0.9375rem] font-semibold">{label}</p>
      <div className="grid justify-items-start gap-2 sm:flex sm:items-start">
        <code
          ref={code}
          className="w-full min-w-0 flex-1 rounded-lg border border-border bg-cream px-3 py-2.5 text-sm wrap-anywhere"
        >
          {text}
        </code>
        {/* As wide as with "Copied", so nothing moves after a click. */}
        <div className="grid w-30 flex-none">
          <Button look="quiet" aria-label={`${copied ? 'Copied' : 'Copy'} ${what}`} onClick={copy}>
            {copied ? <Check size={20} /> : <Copy size={20} />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>
      {result === 'failed' && (
        <p role="alert" className="mt-1.5 font-semibold text-red">
          Your browser didn&apos;t copy it. The text is selected, so you can copy it yourself.
        </p>
      )}
    </div>
  )
}

/** Shows a new key, the only time that anybody can see it. Only **Done** closes the window. */
export default function NewKeyWindow({ newKey, onClose }) {
  // What happened to the last text. Only that one can be on the clipboard, so only it says so.
  const [last, setLast] = useState({})
  const resultOf = (what) => ({
    what,
    result: last.what === what ? last.result : undefined,
    onResult: (result) => setLast({ what, result }),
  })

  // Closing or reloading the tab would lose the key, so the browser asks first.
  useEffect(() => {
    const ask = (event) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [])

  return (
    // `busy`, so that Esc can't close it: a key that wasn't copied would be lost.
    <Window title="Your new key" wide busy>
      <p>
        <strong className="font-bold">Copy it now.</strong> You can&apos;t see it again after you
        close this window.
      </p>
      <CopyText label="Key" text={newKey} {...resultOf('key')} />
      <CopyText
        label="Command for Claude Code"
        text={commandFor(newKey)}
        {...resultOf('command')}
      />
      <p className="mt-1.5 text-sm text-muted">
        Run it in your own terminal. Never paste a key into a chat with an agent.
      </p>
      <p role="status" className="sr-only">
        {last.result === 'copied' && `The ${last.what} is copied`}
      </p>
      <div className="mt-5 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Window>
  )
}
