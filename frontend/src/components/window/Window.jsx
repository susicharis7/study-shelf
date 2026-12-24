import { useId, useLayoutEffect, useRef } from 'react'

/**
 * A window over the page. While it is open, only the window can be used.
 * `onClose` runs on Esc. While `busy`, the window stays open.
 */
export default function Window({ title, busy, onClose, children }) {
  const dialog = useRef(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    element.showModal()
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
      className="visible m-auto w-[min(27.5rem,calc(100vw-2rem))] cursor-default rounded-xl bg-white px-6 pt-5 pb-6 text-left text-base font-normal text-ink shadow-2xl backdrop:bg-ink/50"
    >
      <h2 id={titleId} className="mb-3.5 text-[1.375rem] leading-tight font-bold wrap-anywhere">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
