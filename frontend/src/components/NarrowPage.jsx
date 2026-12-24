import Bookshelf from './Bookshelf'
import './NarrowPage.css'

/** The page around everything that is shown before logging in. */
export default function NarrowPage({ children }) {
  return (
    <main className="narrow-page">
      <Bookshelf />
      {children}
    </main>
  )
}
