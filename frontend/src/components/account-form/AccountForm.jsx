import { useEffect, useRef, useState } from 'react'
import { startAttempt } from '../../stores/messages'
import Button from '../button/Button'
import Field from '../field/Field'
import PasswordField from '../password-field/PasswordField'

/**
 * The email and password form of the login and register pages.
 * `explain` turns an ApiError into messages: `{ email, password, form }`.
 */
export default function AccountForm({ onSubmit, explain, button, busyButton, password }) {
  const form = useRef(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    form.current.querySelector('[aria-invalid="true"]')?.focus()
  }, [errors])

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const values = new FormData(event.currentTarget)
    setBusy(true)
    setErrors({})
    const showError = startAttempt()
    try {
      await onSubmit(values.get('email'), values.get('password'))
    } catch (error) {
      const reasons = explain(error)
      if (reasons) setErrors(reasons)
      else showError(error)
      setBusy(false)
    }
  }

  return (
    <form ref={form} className="mt-6.5 mb-5 grid gap-4.5" onSubmit={submit} noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      <PasswordField label="Password" name="password" error={errors.password} {...password} />
      {errors.form && (
        <p role="alert" className="font-semibold text-red">
          {errors.form}
        </p>
      )}
      {/* Not `disabled`: that would take the keyboard focus away. */}
      <Button type="submit" aria-disabled={busy}>
        {busy ? busyButton : button}
      </Button>
    </form>
  )
}
