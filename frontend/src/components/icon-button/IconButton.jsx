import { Link } from 'react-router'

/**
 * A square button with only an icon. `label` is its name for screen readers and the mouse.
 * With `to`, it is a link to that page.
 */
export default function IconButton({ label, className = '', ...props }) {
  const shared = {
    'aria-label': label,
    title: label,
    className: `grid size-11 flex-none cursor-pointer place-items-center rounded-lg hover:bg-ink/8 ${className}`,
  }

  if (props.to) return <Link {...shared} {...props} />
  return <button type="button" {...shared} {...props} />
}
