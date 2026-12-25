const LOOKS = {
  main: 'bg-red px-4.5 text-white hover:bg-dark-red',
  quiet: 'border border-border bg-white px-4.5 hover:bg-cream',
  // For places with little room. It is as high as the others.
  narrow: 'border border-border bg-white px-2.5 text-sm hover:bg-cream',
  text: 'px-1.5 text-red underline',
}

/** A button with text. It only submits a form when `type="submit"` is set. */
export default function Button({ type = 'button', look = 'main', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg py-2 font-semibold aria-disabled:cursor-progress ${LOOKS[look]}`}
      {...props}
    />
  )
}
