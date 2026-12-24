import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import AppLayout from './components/app-layout/AppLayout'
import ConnectionPage from './pages/connection/ConnectionPage'
import LoginPage from './pages/login/LoginPage'
import NotesPage from './pages/notes/NotesPage'
import RegisterPage from './pages/register/RegisterPage'
import { useLogin } from './stores/login'

/** Sends visitors to the login page and remembers where they wanted to go. */
function LoggedInOnly() {
  const user = useLogin((login) => login.user)
  const refresh = useLogin((login) => login.refresh)
  const location = useLocation()

  // Coming back to this tab or window: another one may have changed the login.
  useEffect(() => {
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [refresh])

  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />
}

/** Sends logged-in users to the page they wanted. This also runs right after logging in. */
function VisitorsOnly() {
  const user = useLogin((login) => login.user)
  const location = useLocation()

  return user ? <Navigate to={location.state?.from ?? '/'} replace /> : <Outlet />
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
    <BrowserRouter>
      <Routes>
        <Route element={<VisitorsOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<LoggedInOnly />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<NotesPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
