import { Menu } from 'lucide-react'
import { useOutletContext } from 'react-router'

/** The title of a page inside the app, with the button that opens the phone menu. */
export default function PageHeader({ title }) {
  const { menuOpen, openMenu } = useOutletContext()

  return (
    <header className="mb-5.5 flex min-h-11 items-center gap-3">
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={menuOpen}
        onClick={openMenu}
        className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-sand md:hidden"
      >
        <Menu size={20} />
      </button>
      <h1 className="text-2xl font-bold tracking-tight md:text-[1.75rem]">{title}</h1>
    </header>
  )
}
