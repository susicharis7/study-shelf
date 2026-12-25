import { useEffect } from 'react'
import { useNotice } from '../../stores/notice'

const SHOWN_MS = 5000

/** Always on the page, because screen readers only read what changes inside it. */
export default function Notice() {
  const text = useNotice((notice) => notice.text)

  useEffect(() => {
    if (!text) return
    const hide = () => useNotice.setState((now) => (now.text === text ? { text: '' } : now))
    const timer = setTimeout(hide, SHOWN_MS)
    return () => {
      clearTimeout(timer)
      hide()
    }
  }, [text])

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-6 z-10 flex justify-center"
    >
      {text && (
        <p className="flex min-h-11 items-center rounded-lg bg-ink px-4.5 font-semibold text-white shadow-2xl">
          {text}
        </p>
      )}
    </div>
  )
}
