import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { MCP_URL } from '../../services/api'
import Button from '../button/Button'
import Window from '../window/Window'

const commandFor = (key) =>
  `claude mcp add --scope user --transport http study-shelf ${MCP_URL} --header "Authorization: Bearer ${key}"`

/** A text with a button that copies it. `what` is the name of the text for screen readers. */
function CopyText({ label, what, text, copied, onCopy }) {
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-[0.9375rem] font-semibold">{label}</p>
      <div className="grid justify-items-start gap-2 sm:flex sm:items-start">
        <code className="w-full min-w-0 flex-1 rounded-lg border border-border bg-cream px-3 py-2.5 text-sm wrap-anywhere">
          {text}
        </code>
        {/* As wide as with "Copied", so nothing moves after a click. */}
        <div className="grid w-30 flex-none">
          <Button
            look="quiet"
            aria-label={`${copied ? 'Copied' : 'Copy'} ${what}`}
            onClick={() => onCopy(what, text)}
          >
            {copied ? <Check size={20} /> : <Copy size={20} />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Shows a new key, the only time that anybody can see it. Only **Done** closes the window. */
export default function NewKeyWindow({ newKey, onClose }) {
  // Only the last text that was copied is on the clipboard, so only one button says so.
  const [copied, setCopied] = useState()
  const [failed, setFailed] = useState(false)

  async function copy(what, text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setFailed(false)
    } catch {
      setCopied()
      setFailed(true)
    }
  }

  return (
    // `busy`, so that Esc can't close it: a key that wasn't copied would be lost.
    <Window title="Your new key" wide busy>
      <p>
        <strong className="font-bold">Copy it now.</strong> You can&apos;t see it again after you
        close this window.
      </p>
      <CopyText label="Key" what="key" text={newKey} copied={copied === 'key'} onCopy={copy} />
      <CopyText
        label="Command for Claude Code"
        what="command"
        text={commandFor(newKey)}
        copied={copied === 'command'}
        onCopy={copy}
      />
      <p className="mt-1.5 text-sm text-muted">
        Run it in your own terminal. Never paste a key into a chat with an agent.
      </p>
      <p role="status" className="sr-only">
        {copied && `The ${copied} is copied`}
      </p>
      {failed && (
        <p role="alert" className="mt-3.5 font-semibold text-red">
          Your browser didn&apos;t copy it. Select the text and copy it yourself.
        </p>
      )}
      <div className="mt-5 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Window>
  )
}
