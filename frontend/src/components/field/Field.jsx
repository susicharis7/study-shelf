import Labelled from './Labelled'

/** A labelled input. A `multiline` one is higher, and the student can make it even higher. */
export default function Field({ label, hint, error, multiline, ...props }) {
  const Input = multiline ? 'textarea' : 'input'

  return (
    <Labelled label={label} hint={hint} error={error}>
      {({ className, ...field }) => (
        <Input
          className={`${className} ${multiline ? 'block min-h-65 resize-y py-2.5' : 'min-h-11'}`}
          {...field}
          {...props}
        />
      )}
    </Labelled>
  )
}
