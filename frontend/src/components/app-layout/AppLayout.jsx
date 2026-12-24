import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import Sidebar from '../sidebar/Sidebar'

/** The sidebar next to every page. On a phone, it is a menu that slides in. */
export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const page = useRef(null)
  const closeButton = useRef(null)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return

    const menuButton = page.current.querySelector('[aria-expanded]')
    const wideScreen = window.matchMedia('(width >= 48rem)')
    const closeOnEscape = (event) => event.key === 'Escape' && setOpen(false)
    const closeWhenWide = () => setOpen(false)

    closeButton.current.focus()
    window.addEventListener('keydown', closeOnEscape)
    wideScreen.addEventListener('change', closeWhenWide)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      wideScreen.removeEventListener('change', closeWhenWide)
      menuButton?.focus()
    }
  }, [open])

  return (
    <div className="md:grid md:grid-cols-[16.5rem_minmax(0,1fr)]">
      {/* The closed menu is `invisible`, so the keyboard can't reach it either. */}
      <aside
        className={`fixed inset-y-0 left-0 z-20 h-dvh w-71 max-w-[85vw] duration-200 motion-reduce:transition-none md:visible md:sticky md:top-0 md:w-auto md:max-w-none md:translate-x-0 md:transition-none ${
          open ? 'transition-transform' : 'invisible -translate-x-full transition-[translate,visibility]'
        }`}
      >
        <Sidebar
          onNavigate={close}
          closeButton={
            <button
              ref={closeButton}
              type="button"
              aria-label="Close menu"
              onClick={close}
              className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-white/50 md:hidden"
            >
              <X size={20} />
            </button>
          }
        />
      </aside>
      {open && (
        <div
          data-testid="outside-menu"
          onClick={close}
          className="fixed inset-0 z-10 bg-ink/50 md:hidden"
        />
      )}
      {/* `inert` keeps the keyboard and screen readers inside the open menu. */}
      <main ref={page} inert={open} className="min-w-0 px-4 pt-4 pb-10 md:px-8 md:pt-6.5 md:pb-12">
        <Outlet context={{ menuOpen: open, openMenu: () => setOpen(true) }} />
      </main>
    </div>
  )
}
