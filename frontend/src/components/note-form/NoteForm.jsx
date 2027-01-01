import { Trash } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cleanName, tooLong } from '../../services/names'
import { dropDraft, getDraft, keepDraft, setSaving } from '../../stores/drafts'
import { startAttempt } from '../../stores/messages'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'
import DateField from '../date-field/DateField'
import DeleteWindow from '../delete-window/DeleteWindow'
import DiscardWindow from '../discard-window/DiscardWindow'
import Field from '../field/Field'
import Select from '../select/Select'
import { STATUSES } from '../status-label/statuses'
import TagPicker from '../tag-picker/TagPicker'

const TITLE_LENGTH = 200
const TEXT_LENGTH = 50_000

const GONE = "This note doesn't exist anymore. It may have been deleted."
const REFUSED = {
  title: "This title has characters that can't be used",
  body: "This text has characters that can't be used",
  course_id: 'This course was deleted. Choose another one.',
  tag_ids: 'One of the tags was deleted. Save again to keep the note without it.',
}

/** The reasons for the fields that the API refused. */
const explain = (error) =>
  Object.fromEntries(
    (error.fields ?? [])
      .filter((field) => field in REFUSED)
      .map((field) => [field, REFUSED[field]]),
  )

const sameValue = (a, b) =>
  Array.isArray(a) ? a.toSorted().join() === b.toSorted().join() : Object.is(a, b)

/**
 * Writes or changes a note. `start` has its values, with the same names as in the API.
 * `id` is missing for a new note. `onDelete` is only for a note that already exists.
 * `onSave` gets all values and those that changed. It returns whether they were saved.
 */
export default function NoteForm({ id, start, onSave, onCancel, onDelete }) {
  const draftOf = id ?? 'new'
  const [draft] = useState(() => getDraft(draftOf))
  const courses = useShelf((shelf) => shelf.courses)
  const tags = useShelf((shelf) => shelf.tags)
  const [values, setValues] = useState({ ...start, ...draft?.changes })
  const [tagText, setTagText] = useState(draft?.tagText ?? '')
  const [errors, setErrors] = useState({})
  const [failures, setFailures] = useState(0)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(null)
  const form = useRef(null)

  // Another tab can delete the chosen course or a chosen tag.
  const course = courses.find(({ id }) => id === values.course_id)
  const existing = (ids) => ids.filter((one) => tags.some((tag) => tag.id === one))
  const tagIds = existing(values.tag_ids)
  const textTooLong = tooLong(values.body, TEXT_LENGTH, 'text')

  useEffect(() => {
    form.current.querySelector('[aria-invalid="true"]')?.focus()
  }, [failures])

  function changesIn(now) {
    const before = { ...start, tag_ids: existing(start.tag_ids) }
    return Object.fromEntries(
      Object.entries(now).filter(([field, value]) => !sameValue(value, before[field])),
    )
  }

  const changes = changesIn({ ...values, tag_ids: tagIds })
  // Choosing only the course of a new note is not worth keeping.
  const unsaved = Object.keys(changes).some((field) => id || field !== 'course_id') || tagText !== ''

  // After every change, because an expired login can close the form at any time.
  // `useLayoutEffect` leaves no moment in which another student could log in first.
  useLayoutEffect(() => {
    if (!unsaved) dropDraft(draftOf)
    // A new note keeps its course, wherever the form is opened the next time.
    else keepDraft(draftOf, { changes: !id && course ? { course_id: course.id, ...changes } : changes, tagText })
  })

  function discard() {
    dropDraft(draftOf)
    onCancel()
  }

  function fail(reasons) {
    setErrors(reasons)
    setFailures((count) => count + 1)
  }

  /** `value` can also be a function that makes the new value from the current one. */
  const set = (name) => (value) => {
    // It would get lost, because the note is already on its way.
    if (busy) return
    setValues((now) => ({ ...now, [name]: value instanceof Function ? value(now[name]) : value }))
    setErrors((now) => ({ ...now, [name]: undefined }))
  }
  function typeTag(text) {
    if (busy) return
    setTagText(text)
    setErrors((now) => ({ ...now, tag_ids: undefined, tag_text: undefined }))
  }
  const typeInto = (name) => (event) => set(name)(event.target.value)

  function findMistakes(title) {
    const mistakes = {
      title: title ? tooLong(title, TITLE_LENGTH, 'title') : 'Enter a title',
      course_id: course ? undefined : 'Choose a course',
      body: textTooLong,
      tag_text: cleanName(tagText) && 'Choose or create this tag, or clear the field',
    }
    return Object.values(mistakes).some(Boolean) && mistakes
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const title = cleanName(values.title)
    const mistakes = findMistakes(title)
    if (mistakes) return fail(mistakes)

    setBusy(true)
    setSaving(draftOf, true)
    setErrors({})
    const showError = startAttempt()
    try {
      const all = { ...values, title, tag_ids: tagIds }
      if (await onSave(all, changesIn(all))) dropDraft(draftOf)
    } catch (error) {
      const reasons = explain(error)
      if (Object.keys(reasons).length > 0) fail(reasons)
      else if (error.status === 404) showError(error, GONE)
      else showError(error)
      setBusy(false)
    } finally {
      setSaving(draftOf, false)
    }
  }

  return (
    <>
      {draft && unsaved && (
        <p className="mb-4.5 max-w-180 rounded-lg bg-to-study px-3 py-2.5 text-to-study-text">
          Your text from last time is still here, but it is not saved yet.
        </p>
      )}
      <form ref={form} onSubmit={submit} noValidate className="grid max-w-180 grid-cols-1 gap-4.5">
        <Field
          label="Title"
          autoComplete="off"
          value={values.title}
          onChange={typeInto('title')}
          readOnly={busy}
          error={errors.title}
        />
        <Select
          label="Course"
          value={course?.id ?? ''}
          onChange={(event) => set('course_id')(Number(event.target.value))}
          error={errors.course_id}
        >
          {!course && <option value="">Choose a course</option>}
          {courses.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
        <Field
          multiline
          label="Text"
          value={values.body}
          onChange={typeInto('body')}
          readOnly={busy}
          error={textTooLong || errors.body}
        />
        <div className="grid gap-4.5 md:grid-cols-2">
          <Select label="Status" value={values.status} onChange={typeInto('status')}>
            {Object.entries(STATUSES).map(([value, { name }]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </Select>
          <DateField
            label="Review by (optional)"
            value={values.review_due_date}
            onChange={set('review_due_date')}
          />
        </div>
        <TagPicker
          label="Tags (optional)"
          chosenIds={tagIds}
          text={tagText}
          error={errors.tag_ids || errors.tag_text}
          onChange={set('tag_ids')}
          onText={typeTag}
        />
        <div className="flex flex-wrap justify-between gap-2.5">
          {onDelete && (
            <Button look="danger" aria-disabled={busy} onClick={() => !busy && setAsking('delete')}>
              <Trash size={20} />
              Delete note
            </Button>
          )}
          {/* These two stay together when there is no room for all three. */}
          <div className="ml-auto flex gap-2.5">
            <Button
              look="quiet"
              aria-disabled={busy}
              onClick={() => !busy && (unsaved ? setAsking('discard') : onCancel())}
            >
              Cancel
            </Button>
            <Button type="submit" aria-disabled={busy}>
              {busy ? 'Saving…' : 'Save note'}
            </Button>
          </div>
        </div>
      </form>
      {asking === 'discard' && (
        <DiscardWindow onDiscard={discard} onClose={() => setAsking(null)} />
      )}
      {asking === 'delete' && (
        <DeleteWindow
          name={start.title}
          button="Delete note"
          onDelete={() => onDelete().then(() => dropDraft(draftOf))}
          onClose={() => setAsking(null)}
        >
          This can&apos;t be undone.
        </DeleteWindow>
      )}
    </>
  )
}
