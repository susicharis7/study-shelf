/** The main red button. It only submits a form when `type="submit"` is set. */
export default function Button({ type = 'button', ...props }) {
  return (
    <button
      type={type}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-red px-4.5 py-2 font-semibold text-white hover:bg-dark-red aria-disabled:cursor-progress"
      {...props}
    />
  )
}
