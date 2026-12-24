import { useId } from 'react'
import './Field.css'

/** A labelled input. Its hint and error are read out together with it. */
export default function Field({ label, hint, error, ...props }) {
  const id = useId()
  const hintId = hint && `${id}-hint`
  const errorId = error && `${id}-error`

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
        {...props}
      />
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  )
}
