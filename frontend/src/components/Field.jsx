import { useId } from 'react'
import './Field.css'

/** A labelled input. Its hint, or the error in its place, is read out together with it. */
export default function Field({ label, hint, error, ...props }) {
  const id = useId()
  const note = error || hint

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={note && `${id}-note`}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  )
}
