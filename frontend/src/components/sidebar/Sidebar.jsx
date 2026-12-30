import { Key, Library, LogOut, Mail, MessageCircleQuestionMark, Tag, UserRound } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { useLogin } from '../../stores/login'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'
import CoursePile from '../course-pile/CoursePile'
import Logo from '../logo/Logo'
import NoteCount from '../note-count/NoteCount'

const LINK =
  'flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/50 aria-[current=page]:bg-white aria-[current=page]:font-semibold'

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
          We couldn&apos;t confirm that you are logged out. Please try again.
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
  const ready = useShelf((shelf) => shelf.status === 'ready')
  // Every note is in exactly one course.
  const noteCount = useShelf((shelf) => shelf.courses.reduce((sum, one) => sum + one.note_count, 0))

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-sand px-3.5 pt-5 pb-3.5">
      <div className="flex min-h-11 items-center justify-between pb-4 pl-2.5">
        <Logo />
        {closeButton}
      </div>
      <nav aria-label="Main" className="shrink-0 grow pb-4">
        <NavLink to="/" end onClick={onNavigate} className={LINK}>
          <Library size={20} />
          <span className="flex-1">All notes</span>
          {ready && <NoteCount count={noteCount} />}
        </NavLink>
        <NavLink to="/ask" onClick={onNavigate} className={LINK}>
          <MessageCircleQuestionMark size={20} />
          Ask
        </NavLink>
        <NavLink to="/tags" onClick={onNavigate} className={LINK}>
          <Tag size={20} />
          Tags
        </NavLink>
        <NavLink to="/keys" onClick={onNavigate} className={LINK}>
          <Key size={20} />
          Access keys
        </NavLink>
        <NavLink to="/daily-email" onClick={onNavigate} className={LINK}>
          <Mail size={20} />
          Daily email
        </NavLink>
        <CoursePile onNavigate={onNavigate} />
      </nav>
      <Account />
    </div>
  )
}
