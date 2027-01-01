import { ArrowLeft } from 'lucide-react'
import { useLocation, useParams } from 'react-router'
import Button from '../../components/button/Button'
import MenuButton from '../../components/menu-button/MenuButton'
import NoteNotFound from '../../components/note-not-found/NoteNotFound'
import NoteDetails from '../../components/whole-note/NoteDetails'
import { useWholeNote } from '../../components/whole-note/useWholeNote'
import { UNREACHABLE } from '../../services/api'
import { usePageName } from '../../services/usePageName'
import { useShelf } from '../../stores/shelf'

function Missing() {
  usePageName('Note not found')

  return (
    <>
      <h1 className="sr-only">Note not found</h1>
      <NoteNotFound />
    </>
  )
}

function Note({ id }) {
  const { note, problem, tryAgain } = useWholeNote(id)
  const course = useShelf((shelf) => shelf.courses.find((one) => one.id === note?.course_id))
  usePageName(note?.title ?? 'Note')

  function retry() {
    // The button disappears, so the keyboard continues at the start of the page.
    document.querySelector('main').focus()
    tryAgain()
  }

  if (problem === 'missing') return <Missing />
  if (!note) {
    return (
      <>
        <h1 className="sr-only">Note</h1>
        {!problem && <p className="text-muted">Loading the note…</p>}
        {problem && (
          <div role="alert" className="grid justify-items-start gap-4">
            <p>{UNREACHABLE}</p>
            <Button onClick={retry}>Try again</Button>
          </div>
        )}
      </>
    )
  }

  return (
    <article className="max-w-190 rounded-xl bg-white shadow-md shadow-wood/10">
      <header className="border-b border-sand px-6 pt-5 pb-3.5">
        <p className="min-h-5 text-sm text-muted wrap-anywhere">{course?.name}</p>
        <h1 className="text-2xl leading-tight font-bold wrap-anywhere md:text-[1.625rem]">
          {note.title}
        </h1>
      </header>
      <div className="min-h-50 px-6 py-4.5 whitespace-pre-wrap wrap-anywhere">
        {note.body || <p className="text-muted">This note has no text.</p>}
      </div>
      <NoteDetails note={note} />
    </article>
  )
}

/** One note on its own page. The sources of an answer lead here, with `fromAsk` in the `state`. */
export default function NotePage() {
  const { id } = useParams()
  const fromAsk = useLocation().state?.fromAsk

  return (
    <>
      {/* Without the way back, only a phone needs this row, for its menu. */}
      <div className={`mb-2 flex min-h-11 items-center gap-3 ${fromAsk ? '' : 'md:hidden'}`}>
        <MenuButton />
        {fromAsk && (
          <Button look="back" to="/ask">
            <ArrowLeft size={20} />
            Back to Ask
          </Button>
        )}
      </div>
      {/* `key` starts every note afresh, without the text of the one before. */}
      {/^\d+$/.test(id) ? <Note key={id} id={id} /> : <Missing />}
    </>
  )
}
