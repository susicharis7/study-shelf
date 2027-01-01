import { Link, useLocation } from 'react-router'
import AccountForm from '../../components/account-form/AccountForm'
import NarrowPage from '../../components/narrow-page/NarrowPage'
import { useLogin } from '../../stores/login'

function explain({ status, fields }) {
  if (status === 401) return { form: 'Wrong email or password.' }
  if (status === 422) {
    return {
      email: fields.includes('email') && 'Enter a valid email address.',
      password: fields.includes('password') && 'Enter your password, at most 128 characters.',
    }
  }
}

export default function LoginPage() {
  const logIn = useLogin((login) => login.logIn)
  const { state } = useLocation()

  return (
    <NarrowPage title="Study Shelf" name="Log in">
      <p className="text-muted">Your notes for every course, in one place.</p>
      <AccountForm
        onSubmit={logIn}
        explain={explain}
        button="Log in"
        busyButton="Logging in…"
        password={{ autoComplete: 'current-password' }}
      />
      <p>
        New here?{' '}
        <Link to="/register" state={state} className="text-red underline">
          Create an account
        </Link>
      </p>
    </NarrowPage>
  )
}
