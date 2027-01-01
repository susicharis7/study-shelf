import { usePageName } from '../../services/usePageName'
import MenuButton from '../menu-button/MenuButton'

/**
 * The title of a page, with the button for the phone menu. `children` are small buttons next to
 * the title. `action` is the main button of the page, which is as wide as the page on a phone.
 * `compact` is for the top of a window: the button stays next to
 * the title. The title is also the name of the browser tab.
 */
export default function PageHeader({ title, children, action, compact }) {
  usePageName(title)

  return (
    <header
      className={`flex min-h-11 items-start gap-3 ${compact ? '' : 'mb-5.5 max-md:flex-wrap'}`}
    >
      <MenuButton />
      <h1 className="min-w-0 py-1.5 text-2xl leading-8 font-bold tracking-tight wrap-anywhere max-md:flex-1 md:text-[1.75rem]">
        {title}
      </h1>
      {children && <div className="flex flex-none">{children}</div>}
      {action && (
        <div className={`grid flex-none md:ml-auto ${compact ? '' : 'max-md:w-full'}`}>{action}</div>
      )}
    </header>
  )
}
