import { usePageName } from '../../services/usePageName'
import Bookshelf from '../bookshelf/Bookshelf'

/** The page around everything that is shown before logging in. `name` is for the browser tab. */
export default function NarrowPage({ title, name = title, children }) {
  usePageName(name)

  return (
    <main className="mx-auto max-w-100 px-5 py-8 md:pt-13">
      <Bookshelf />
      <h1 className="mt-6.5 mb-1 text-3xl leading-tight font-bold tracking-tight">{title}</h1>
      {children}
    </main>
  )
}
