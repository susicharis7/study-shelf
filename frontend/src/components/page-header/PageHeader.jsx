import { Menu } from 'lucide-react'
import { useOutletContext } from 'react-router'
import IconButton from '../icon-button/IconButton'

/**
 * The title of a page, with the button for the phone menu. `children` are small buttons next to
 * the title. `action` is the main button of the page, which is as wide as the page on a phone.
 */
export default function PageHeader({ title, children, action }) {
  const { menuOpen, openMenu } = useOutletContext()

  return (
    <header className="mb-5.5 flex min-h-11 items-start gap-3 max-md:flex-wrap">
      <IconButton
        label="Open menu"
        aria-expanded={menuOpen}
        onClick={openMenu}
        className="md:hidden"
      >
        <Menu size={20} />
      </IconButton>
      <h1 className="min-w-0 py-1.5 text-2xl leading-8 font-bold tracking-tight wrap-anywhere max-md:flex-1 md:text-[1.75rem]">
        {title}
      </h1>
      {children && <div className="flex flex-none">{children}</div>}
      {action && <div className="grid flex-none max-md:w-full md:ml-auto">{action}</div>}
    </header>
  )
}
