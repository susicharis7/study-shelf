import { Link, useLocation } from 'react-router'
import AccountForm from '../components/AccountForm'
import NarrowPage from '../components/NarrowPage'
import { useLogin } from '../stores/login'

function explain({ status, fields }) {
  if (status === 409) return { email: 'This email is already registered.' }
  if (status === 422) {
    return {
      email: fields.includes('email') && 'Enter a valid email address.',
      password: fields.includes('password') && 'The password must have 12 to 128 characters.',
    }
  }
}

export default function RegisterPage() {
  const register = useLogin((login) => login.register)
  const { state } = useLocation()

  return (
    <NarrowPage>
      <h1>Create your account</h1>
      <p className="muted">Start your own shelf of notes.</p>
      <AccountForm
        onSubmit={register}
        explain={explain}
        button="Create account"
        busyButton="Creating your account…"
        password={{ autoComplete: 'new-password', hint: 'Use at least 12 characters.' }}
      />
      <p>
        Already have an account?{' '}
        <Link to="/login" state={state}>
          Log in
        </Link>
      </p>
    </NarrowPage>
  )
}
