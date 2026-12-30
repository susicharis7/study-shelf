import { MessageCircleQuestionMark, Plus, TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import AddNote from '../../components/add-note/AddNote'
import Answer from '../../components/answer/Answer'
import Button from '../../components/button/Button'
import EmptyShelf from '../../components/empty-shelf/EmptyShelf'
import Library from '../../components/library/Library'
import Message from '../../components/message/Message'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { UNREACHABLE } from '../../services/api'
import { cleanName, tooLong } from '../../services/names'
import { useChat } from '../../stores/chat'
import { useShelf } from '../../stores/shelf'

const QUESTION_LENGTH = 500
/** The status of a question that the API can't read, and of one too many for today. */
const WRONG = 422
const NONE_LEFT = 429

function explain(status) {
  if (status === 503) {
    return "Ask can't answer right now. The AI models are busy, or today's free questions are used up."
  }
  if (status === NONE_LEFT) return "You've asked 20 questions today. You can ask again tomorrow."
  if (status === 409) return 'Your last question is still being answered. Please wait a moment.'
  if (status === WRONG) return "This question has characters that can't be used."
  if (status === 401) return 'Your login had expired.'
  return UNREACHABLE
}

function Intro() {
  return (
    <div className="m-auto grid max-w-120 justify-items-center gap-2.5 py-6 text-center">
      <MessageCircleQuestionMark size={36} />
      <h2 className="text-[1.375rem] leading-tight font-bold">Ask your notes a question</h2>
      <p>You get a short answer with links to the notes it comes from. Ask in English.</p>
      <p className="mt-2 rounded-lg bg-sand px-4 py-3 text-left text-[0.9375rem]">
        <strong>Before you ask:</strong> your question and the parts of your notes that match it go
        to Groq, an AI service. Groq may not train AI models with them, but it can keep them for up
        to 30 days to look into errors or abuse.
      </p>
    </div>
  )
}

/** A question and what came back. Only the last one can be sent again. */
function Turn({ turn, onRetry }) {
  const { question, status, error, sources } = turn

  return (
    <li className="grid scroll-mt-4 gap-4">
      <p className="max-w-[80%] justify-self-end rounded-xl rounded-br-xs bg-sand px-4 py-2.5 font-semibold wrap-anywhere">
        <span className="sr-only">You: </span>
        {question}
      </p>
      <div className="min-w-0 rounded-lg border border-sand bg-cream px-5 py-4">
        {status === 'waiting' && (
          <>
            <p className="font-semibold motion-safe:animate-pulse">Reading your notes…</p>
            <p className="text-muted">This takes a few seconds, or longer when many notes are new.</p>
          </>
        )}
        {status === 'answered' && <Answer {...turn} onAskAgain={onRetry} />}
        {status === 'failed' && (
          <div className="grid gap-3">
            {/* From before, when sending the question again failed */}
            {sources && (
              <div>
                <Answer {...turn} />
              </div>
            )}
            <p className="flex gap-2 font-semibold">
              <TriangleAlert size={20} className="mt-0.5 flex-none text-red" />
              {explain(error)}
            </p>
            {onRetry && error !== WRONG && error !== NONE_LEFT && (
              <div>
                <Button look="quiet" onClick={onRetry}>
                  Try again
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

function Chat({ field }) {
  const { turns, typed, type, ask, tryAgain } = useChat()
  const list = useRef(null)
  const last = turns.at(-1)
  const waiting = last?.status === 'waiting'
  const question = cleanName(typed)
  const mistake = tooLong(question, QUESTION_LENGTH, 'question')

  // The newest question goes to the top, so there is room for its answer.
  useEffect(() => {
    if (last) list.current.lastElementChild.scrollIntoView({ block: 'start' })
  }, [last])

  function submit(event) {
    event.preventDefault()
    if (question && !mistake && !waiting) ask(question)
    else field.current.focus()
  }

  function retry() {
    // The button disappears, so the keyboard continues in the field.
    field.current.focus()
    tryAgain(last.id)
  }

  return (
    <>
      {/* The keyboard can scroll it too. `relative` keeps the hidden texts inside, so the title above
          and the field below never scroll away. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Questions and answers"
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 focus-visible:-outline-offset-3 md:px-6"
      >
        {!last && <Intro />}
        {/* Screen readers read what is added to a `log`, also while the keyboard is in the field. */}
        <div role="log" aria-label="Chat">
          <ol ref={list} className="grid grid-cols-1 gap-4 py-5 empty:hidden">
            {turns.map((turn) => (
              <Turn key={turn.id} turn={turn} onRetry={turn === last ? retry : undefined} />
            ))}
          </ol>
        </div>
      </div>
      <form onSubmit={submit} noValidate className="border-t border-sand px-4 pt-3.5 pb-3.5 md:px-6">
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <div className="flex gap-2">
          <input
            ref={field}
            id="question"
            autoComplete="off"
            enterKeyHint="send"
            placeholder={last ? 'Ask something else…' : 'What do you want to know?'}
            value={typed}
            onChange={(event) => type(event.target.value)}
            aria-invalid={Boolean(mistake)}
            aria-describedby="question-note"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-white px-3 placeholder:text-muted aria-invalid:border-red"
          />
          <Button type="submit" aria-disabled={waiting}>
            Ask
          </Button>
        </div>
        <div id="question-note" className="mt-1.5 text-sm">
          {mistake && <p className="text-red">{mistake}</p>}
          <p className="text-muted">AI can make mistakes, so check the sources.</p>
        </div>
      </form>
    </>
  )
}

/** A chat with the student's own notes. The chat itself is in the store, so it outlives the page. */
export default function AskPage() {
  const status = useShelf((shelf) => shelf.status)
  const empty = useShelf((shelf) => shelf.courses.length === 0)
  const hasNotes = useShelf((shelf) => shelf.courses.some(({ note_count: count }) => count > 0))
  const started = useChat((chat) => chat.turns.length > 0)
  const waiting = useChat((chat) => chat.turns.at(-1)?.status === 'waiting')
  const clear = useChat((chat) => chat.clear)
  const field = useRef(null)

  function startAgain() {
    clear()
    field.current.focus()
  }

  return (
    // As high as the screen and as wide as the page, so the margins cover the space around a page.
    <div className="relative -mx-4 -mt-4 -mb-10 flex h-dvh min-h-120 justify-center p-3 md:-mx-8 md:-mt-6.5 md:-mb-12 md:p-6.5">
      <Library busy={waiting} />
      <div className="relative flex w-full max-w-190 flex-col overflow-hidden rounded-xl border border-sand bg-white shadow-xl shadow-wood/25">
        <div className="border-b border-sand px-3 py-2.5 md:px-6">
          <PageHeader
            compact
            title="Ask"
            action={
              hasNotes &&
              started && (
                <Button look="quiet" onClick={startAgain}>
                  <Plus size={20} />
                  New chat
                </Button>
              )
            }
          />
        </div>
        {status === 'ready' && hasNotes ? (
          <Chat field={field} />
        ) : (
          <div className="overflow-y-auto p-6">
            {status !== 'ready' && <ShelfStatus />}
            {status === 'ready' && empty && (
              <EmptyShelf text="Ask answers from your notes. Add a course first, then write a note in it." />
            )}
            {status === 'ready' && !empty && (
              <Message title="No notes yet" text="Ask answers from your notes, so write the first one.">
                <AddNote />
              </Message>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
