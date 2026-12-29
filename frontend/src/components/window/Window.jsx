import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef } from 'react'
import IconButton from '../icon-button/IconButton'

const BASE =
  'visible m-auto cursor-default rounded-xl bg-white text-left text-base font-normal text-ink shadow-2xl backdrop:bg-ink/50'
const SMALL = 'w-[min(27.5rem,calc(100vw-2rem))] px-6 pt-5 pb-6'
const WIDE = 'w-[min(35rem,calc(100vw-2rem))] px-6 pt-5 pb-6'
const LARGE =
  'flex max-h-[min(47.5rem,calc(100dvh-3rem))] w-[min(42.5rem,calc(100vw-2rem))] max-w-none flex-col'

/**
 * A window over the page. While it is open, only the window can be used.
 * `onClose` runs on Esc. While `busy`, the window stays open.
 * A `wide` window has room for longer lines.
 * A `large` window is for reading. It has a close button, and `above` is a line over the title.
 * The keyboard starts at the element with `data-start`, or at the first field or button.
 */
export default function Window({ title, above, wide, large, busy, onClose, children }) {
  const dialog = useRef(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    element.showModal()
    element.querySelector('[data-start]')?.focus()
    return () => {
      // Closing it returns the keyboard to the button that opened it. That button can be gone,
      // for example after deleting a tag. Then the keyboard continues at the start of the page.
      element.close()
      const focused = document.activeElement
      if (focused === document.body || element.contains(focused)) {
        document.querySelector('main')?.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onKeyDown={(event) => {
        // Esc closes only the window, not the phone menu behind it.
        event.stopPropagation()
        // Browsers may close a window on the second Esc, whatever `onCancel` says.
        if (busy && event.key === 'Escape') event.preventDefault()
      }}
      className={`${BASE} ${large ? LARGE : wide ? WIDE : SMALL}`}
    >
      {large ? (
        <div className="flex items-start gap-3 border-b border-sand py-3.5 pr-3 pl-6">
          <div className="min-w-0 flex-1 pt-1.5">
            <p className="text-sm text-muted wrap-anywhere">{above}</p>
            <h2 id={titleId} className="text-2xl leading-tight font-bold wrap-anywhere">
              {title}
            </h2>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
      ) : (
        <h2 id={titleId} className="mb-3.5 text-[1.375rem] leading-tight font-bold wrap-anywhere">
          {title}
        </h2>
      )}
      {children}
    </dialog>
  )
}
