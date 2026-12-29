import { Menu } from 'lucide-react'
import { useOutletContext } from 'react-router'
import IconButton from '../icon-button/IconButton'

/** Opens the menu on a phone. Every page needs it once. */
export default function MenuButton() {
  const { menuOpen, openMenu } = useOutletContext()

  return (
    <IconButton label="Open menu" aria-expanded={menuOpen} onClick={openMenu} className="md:hidden">
      <Menu size={20} />
    </IconButton>
  )
}
