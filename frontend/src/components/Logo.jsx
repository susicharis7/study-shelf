import { Books } from './Bookshelf'
import './Logo.css'

export default function Logo() {
  return (
    <span className="logo">
      <Books count={4} scale={0.26} />
      Study Shelf
    </span>
  )
}
