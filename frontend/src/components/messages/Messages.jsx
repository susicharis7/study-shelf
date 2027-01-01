import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { useLogin } from '../../stores/login'
import { closeMessage, useMessages } from '../../stores/messages'

const LOOKS = {
  // A phone has room for only one over the buttons. An error is never hidden.
  success: { Icon: CircleCheck, border: 'border-green max-md:not-first:hidden', color: 'text-green' },
  error: { Icon: CircleAlert, border: 'border-red', color: 'text-red' },
}

// Over the page, but not over its buttons: on a computer below the title, and on a phone next to
// the menu button, which is there after the login.
const PAGE = 'top-2 right-2 md:top-22 md:right-5 md:left-auto'
const WINDOW = 'inset-x-4 top-4 md:right-5 md:left-auto'

/**
 * The messages over the page. An open window makes everything outside it unusable, so each window
 * has its own place for errors (`inWindow`), and the one of the page stays empty meanwhile. A
 * success closes the window, so it is shown after that. Both places are always there, because
 * screen readers only read what changes inside them.
 */
export default function Messages({ inWindow = false }) {
  const { list, windows } = useMessages()
  const loggedIn = useLogin((login) => Boolean(login.user))
  // Where the keyboard was before it came to a message
  const before = useRef(null)
  const shown = inWindow ? list.filter(({ kind }) => kind === 'error') : windows > 0 ? [] : list

  function close(id) {
    flushSync(() => closeMessage(id))
    // The button is gone, so the keyboard goes back. If that is gone too, it continues in the open
    // window or at the start of the page.
    if (document.activeElement === document.body) before.current?.focus()
    if (document.activeElement === document.body) {
      const inDialog = document.querySelector('dialog[open] :is(input, button)')
      const next = inDialog ?? document.querySelector('main')
      next?.focus()
    }
  }

  return (
    <div
      aria-live="polite"
      onFocus={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) before.current = relatedTarget
      }}
      className={`pointer-events-none fixed z-30 grid gap-2.5 md:max-w-90 md:justify-items-end ${
        inWindow ? WINDOW : `${PAGE} ${loggedIn ? 'left-17' : 'left-2'}`
      }`}
    >
      {shown.map(({ id, kind, text }) => {
        const { Icon, border, color } = LOOKS[kind]
        return (
          <div
            key={id}
            data-message
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border-l-5 bg-white py-1 pr-1 pl-3 text-left text-[0.9375rem] leading-snug font-semibold text-ink shadow-2xl transition motion-safe:starting:-translate-y-3 motion-safe:starting:opacity-0 ${border}`}
          >
            <Icon size={22} className={`flex-none ${color}`} />
            <p role={kind === 'error' ? 'alert' : undefined} className="min-w-0 flex-1 py-1.5 wrap-anywhere">
              {text}
            </p>
            <button
              type="button"
              aria-label="Close message"
              title="Close message"
              onClick={() => close(id)}
              className="grid size-11 flex-none cursor-pointer place-items-center rounded-lg text-muted hover:bg-ink/8"
            >
              <X size={18} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
