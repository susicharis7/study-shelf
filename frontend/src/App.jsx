import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import AppLayout from './components/app-layout/AppLayout'
import AskPage from './pages/ask/AskPage'
import ConnectionPage from './pages/connection/ConnectionPage'
import CoursePage from './pages/course/CoursePage'
import KeysPage from './pages/keys/KeysPage'
import LoginPage from './pages/login/LoginPage'
import NotePage from './pages/note/NotePage'
import NoteFormPage from './pages/note-form/NoteFormPage'
import NotesPage from './pages/notes/NotesPage'
import RegisterPage from './pages/register/RegisterPage'
import TagsPage from './pages/tags/TagsPage'
import { useLogin } from './stores/login'
import { useShelf } from './stores/shelf'

/** Sends visitors to the login page and remembers where they wanted to go. */
function LoggedInOnly() {
  const user = useLogin((login) => login.user)
  const forgetPage = useLogin((login) => login.forgetPage)
  const expiredFor = useLogin((login) => login.expiredFor)
  const refresh = useLogin((login) => login.refresh)
  const loadShelf = useShelf((shelf) => shelf.load)
  const location = useLocation()
  const userId = user?.id

  useEffect(() => {
    if (userId) loadShelf()
  }, [userId, loadShelf])

  // Coming back to this tab or window: another one may have changed the login or the shelf.
  useEffect(() => {
    const comeBack = async () => {
      // Not at the same time: the shelf could already be the one of another user.
      if (await refresh()) loadShelf()
    }
    window.addEventListener('focus', comeBack)
    document.addEventListener('visibilitychange', comeBack)
    return () => {
      window.removeEventListener('focus', comeBack)
      document.removeEventListener('visibilitychange', comeBack)
    }
  }, [refresh, loadShelf])

  // `key` starts everything afresh when another tab changed the user.
  if (user) return <Outlet key={userId} />
  return (
    <Navigate to="/login" state={forgetPage ? null : { from: location, expiredFor }} replace />
  )
}

/** Sends logged-in users to the page they wanted. This also runs right after logging in. */
function VisitorsOnly() {
  const user = useLogin((login) => login.user)
  const { from, expiredFor } = useLocation().state ?? {}

  if (!user) return <Outlet />
  const mayReturn = !expiredFor || expiredFor === user.id
  const page = mayReturn && from
  // The note form keeps in its `state` where the student came from.
  return <Navigate to={page || '/'} state={page?.state} replace />
}

export default function App() {
  const status = useLogin((login) => login.status)
  const check = useLogin((login) => login.check)

  useEffect(() => {
    check()
  }, [check])

  if (status === 'checking' || status === 'unreachable') {
    return <ConnectionPage unreachable={status === 'unreachable'} onRetry={check} />
  }

  return (
    // Draws the page right after each click. Otherwise the next quick click on a filter would start
    // from the old address, and the one before would be lost.
    <BrowserRouter useTransitions={false}>
      <Routes>
        <Route element={<VisitorsOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<LoggedInOnly />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<NotesPage />} />
            <Route path="/ask" element={<AskPage />} />
            <Route path="/courses/:id" element={<CoursePage />} />
            <Route path="/notes/new" element={<NoteFormPage />} />
            <Route path="/notes/:id" element={<NotePage />} />
            <Route path="/notes/:id/edit" element={<NoteFormPage />} />
            <Route path="/tags" element={<TagsPage />} />
            <Route path="/keys" element={<KeysPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
