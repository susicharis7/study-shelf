/** A round button for a filter or tag. When it is chosen, only its colors change. */
export default function Chip({ Icon, name, dashed, ...props }) {
  return (
    <button
      type="button"
      title={name}
      className={`inline-flex min-h-11 max-w-[min(18rem,100%)] flex-none cursor-pointer items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-[0.9375rem] hover:bg-sand aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white ${dashed ? 'border-dashed' : ''}`}
      {...props}
    >
      {Icon && <Icon size={16} className="flex-none" />}
      <span className="truncate">{name}</span>
    </button>
  )
}
