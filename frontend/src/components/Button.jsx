import './Button.css'

/** The main red button. It only submits a form when `type="submit"` is set. */
export default function Button({ type = 'button', ...props }) {
  return <button type={type} className="button" {...props} />
}
