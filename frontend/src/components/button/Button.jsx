const LOOKS = {
  main: 'bg-red text-white hover:bg-dark-red',
  quiet: 'border border-border bg-white hover:bg-cream',
}

/** A button with text. It only submits a form when `type="submit"` is set. */
export default function Button({ type = 'button', look = 'main', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4.5 py-2 font-semibold aria-disabled:cursor-progress ${LOOKS[look]}`}
      {...props}
    />
  )
}
