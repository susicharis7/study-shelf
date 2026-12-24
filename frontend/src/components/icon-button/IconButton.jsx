/** A square button with only an icon. `label` is its name for screen readers and the mouse. */
export default function IconButton({ label, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 flex-none cursor-pointer place-items-center rounded-lg hover:bg-ink/8 ${className}`}
      {...props}
    />
  )
}
