import { useId } from 'react'

/** A labelled input. Its hint, or the error in its place, is read out together with it. */
export default function Field({ label, hint, error, ...props }) {
  const id = useId()
  const note = error || hint

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.9375rem] font-semibold">
        {label}
      </label>
      <input
        id={id}
        className="min-h-11.5 w-full rounded-lg border border-border bg-white px-3 aria-invalid:border-red"
        aria-invalid={Boolean(error)}
        aria-describedby={note && `${id}-note`}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-red' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  )
}
