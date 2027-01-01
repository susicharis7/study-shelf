import { Link, useLocation } from 'react-router'
import AccountForm from '../../components/account-form/AccountForm'
import NarrowPage from '../../components/narrow-page/NarrowPage'
import { useLogin } from '../../stores/login'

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
    <NarrowPage title="Create your account" name="Create an account">
      <p className="text-muted">Start your own shelf of notes.</p>
      <AccountForm
        onSubmit={register}
        explain={explain}
        button="Create account"
        busyButton="Creating your account…"
        password={{ autoComplete: 'new-password', hint: 'Use at least 12 characters.' }}
      />
      <p>
        Already have an account?{' '}
        <Link to="/login" state={state} className="text-red underline">
          Log in
        </Link>
      </p>
    </NarrowPage>
  )
}
