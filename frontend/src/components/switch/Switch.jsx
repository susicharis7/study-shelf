/** Turns something on or off. The page gives it a `<label>`. */
export default function Switch({ on, ...props }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      // `before` makes the area for a finger bigger than the switch that is drawn.
      className={`relative h-7.5 w-13 flex-none cursor-pointer rounded-full transition-colors before:absolute before:-inset-2 aria-disabled:cursor-progress motion-reduce:transition-none ${
        on ? 'bg-green' : 'bg-border'
      }`}
      {...props}
    >
      <span
        className={`absolute top-0.75 left-0.75 size-6 rounded-full bg-white transition-transform motion-reduce:transition-none ${
          on ? 'translate-x-5.5' : ''
        }`}
      />
    </button>
  )
}
