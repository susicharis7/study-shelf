import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import IconButton from '../icon-button/IconButton'
import Notice from '../notice/Notice'
import Sidebar from '../sidebar/Sidebar'

/** The sidebar next to every page. On a phone, it is a menu that slides in. */
export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const page = useRef(null)
  const closeButton = useRef(null)
  const { pathname } = useLocation()
  const shownPath = useRef(pathname)
  const close = () => setOpen(false)

  // The new page can take away the button that had the keyboard. It then continues in the page.
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    if (document.activeElement === document.body) page.current.focus()
  }, [pathname])

  useEffect(() => {
    if (!open) return

    const main = page.current
    const wideScreen = window.matchMedia('(width >= 48rem)')
    const closeOnEscape = (event) => event.key === 'Escape' && setOpen(false)
    const closeWhenWide = () => setOpen(false)

    closeButton.current.focus()
    window.addEventListener('keydown', closeOnEscape)
    wideScreen.addEventListener('change', closeWhenWide)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      wideScreen.removeEventListener('change', closeWhenWide)
      // Looked up only now, because a link in the menu opens a page with its own button.
      main.querySelector('[aria-expanded]')?.focus()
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
            <IconButton ref={closeButton} label="Close menu" onClick={close} className="md:hidden">
              <X size={20} />
            </IconButton>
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
      <main
        ref={page}
        inert={open}
        tabIndex={-1}
        className="min-w-0 px-4 pt-4 pb-10 outline-none md:px-8 md:pt-6.5 md:pb-12"
      >
        <Outlet context={{ menuOpen: open, openMenu: () => setOpen(true) }} />
      </main>
      <Notice />
    </div>
  )
}
