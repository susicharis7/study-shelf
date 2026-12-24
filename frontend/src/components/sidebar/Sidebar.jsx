import { Library, LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { useLogin } from '../../stores/login'
import Button from '../button/Button'
import Logo from '../logo/Logo'

function Account() {
  const email = useLogin((login) => login.user.email)
  const logOut = useLogin((login) => login.logOut)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleLogOut() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await logOut()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-3 rounded-xl bg-white p-3">
      <div className="flex min-w-0 items-center gap-2.5 text-sm">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-sand">
          <UserRound size={20} />
        </span>
        <span className="truncate" title={email}>
          {email}
        </span>
      </div>
      {failed && (
        <p role="alert" className="text-sm font-semibold text-red">
          Logging out didn&apos;t work. You are still logged in, so please try again.
        </p>
      )}
      <Button onClick={handleLogOut} aria-disabled={busy}>
        <LogOut size={20} />
        {busy ? 'Logging out…' : 'Log out'}
      </Button>
    </div>
  )
}

/** `closeButton` is only for the phone menu. `onNavigate` runs after a click on a link. */
export default function Sidebar({ closeButton, onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-sand px-3.5 pt-5 pb-3.5">
      <div className="flex min-h-11 items-center justify-between pb-3 pl-2.5">
        <Logo />
        {closeButton}
      </div>
      <nav aria-label="Main" className="-mx-1 flex-1 overflow-y-auto p-1">
        <NavLink
          to="/"
          end
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/50 aria-[current=page]:bg-white aria-[current=page]:font-semibold"
        >
          <Library size={20} />
          All notes
        </NavLink>
      </nav>
      <Account />
    </div>
  )
}
