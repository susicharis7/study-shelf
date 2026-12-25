import { useId } from 'react'

/**
 * The label of a field, with its hint, or the error in its place, which are read out with it.
 * `children` gets the properties that connect the field to them, and the look of every field.
 */
export default function Labelled({ label, hint, error, children }) {
  const id = useId()
  const note = error || hint

  return (
    <div className="min-w-0">
      <label id={`${id}-label`} htmlFor={id} className="mb-1.5 block text-[0.9375rem] font-semibold">
        {label}
      </label>
      {children({
        id,
        className:
          'w-full rounded-lg border border-border bg-white px-3 placeholder:text-muted aria-invalid:border-red',
        'aria-invalid': Boolean(error),
        'aria-describedby': note && `${id}-note`,
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-red' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  )
}
