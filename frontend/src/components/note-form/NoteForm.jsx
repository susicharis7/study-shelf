import { Trash } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { UNREACHABLE } from '../../services/api'
import { cleanName, tooLong } from '../../services/names'
import { useShelf } from '../../stores/shelf'
import Button from '../button/Button'
import DateField from '../date-field/DateField'
import DeleteWindow from '../delete-window/DeleteWindow'
import Field from '../field/Field'
import Select from '../select/Select'
import { STATUSES } from '../status-label/statuses'
import TagPicker from '../tag-picker/TagPicker'

const TITLE_LENGTH = 200
const TEXT_LENGTH = 50_000

const REFUSED = {
  title: "This title has characters that can't be used",
  body: "This text has characters that can't be used",
  course_id: 'This course was deleted. Choose another one.',
  tag_ids: 'One of the tags was deleted. Save again to keep the note without it.',
}

function explain(error) {
  if (error.status === 404) return { form: "This note doesn't exist anymore. It may have been deleted." }
  const refused = error.fields?.filter((field) => field in REFUSED) ?? []
  if (refused.length === 0) return { form: UNREACHABLE }
  return Object.fromEntries(refused.map((field) => [field, REFUSED[field]]))
}

/**
 * Writes or changes a note. `start` has its values, with the same names as in the API.
 * `onSave` gets the values to save. `onDelete` is only for a note that already exists.
 */
export default function NoteForm({ start, onSave, onCancel, onDelete }) {
  const courses = useShelf((shelf) => shelf.courses)
  const tags = useShelf((shelf) => shelf.tags)
  const [values, setValues] = useState(start)
  const [tagText, setTagText] = useState('')
  const [errors, setErrors] = useState({})
  const [failures, setFailures] = useState(0)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const form = useRef(null)

  // Another tab can delete the chosen course or a chosen tag.
  const course = courses.find(({ id }) => id === values.course_id)
  const tagIds = values.tag_ids.filter((chosen) => tags.some(({ id }) => id === chosen))
  const textTooLong = tooLong(values.body, TEXT_LENGTH, 'text')

  useEffect(() => {
    form.current.querySelector('[aria-invalid="true"]')?.focus()
  }, [failures])

  function fail(reasons) {
    setErrors(reasons)
    setFailures((count) => count + 1)
  }

  /** `value` can also be a function that makes the new value from the current one. */
  const set = (name) => (value) => {
    setValues((now) => ({ ...now, [name]: value instanceof Function ? value(now[name]) : value }))
    setErrors((now) => ({ ...now, [name]: undefined }))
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
    setErrors({})
    try {
      await onSave({ ...values, title, tag_ids: tagIds })
    } catch (error) {
      fail(explain(error))
      setBusy(false)
    }
  }

  return (
    <>
      <form ref={form} onSubmit={submit} noValidate className="grid max-w-180 gap-4.5">
        <Field
          label="Title"
          autoComplete="off"
          value={values.title}
          onChange={typeInto('title')}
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
          error={errors.tag_ids || (tagText && errors.tag_text)}
          onChange={set('tag_ids')}
          onText={setTagText}
        />
        {errors.form && (
          <p role="alert" className="font-semibold text-red">
            {errors.form}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2.5">
          {onDelete && (
            <Button look="danger" aria-disabled={busy} onClick={() => !busy && setDeleting(true)}>
              <Trash size={20} />
              Delete note
            </Button>
          )}
          {/* These two stay together when there is no room for all three. */}
          <div className="ml-auto flex gap-2.5">
            <Button look="quiet" aria-disabled={busy} onClick={() => !busy && onCancel()}>
              Cancel
            </Button>
            <Button type="submit" aria-disabled={busy}>
              {busy ? 'Saving…' : 'Save note'}
            </Button>
          </div>
        </div>
      </form>
      {deleting && (
        <DeleteWindow
          name={start.title}
          button="Delete note"
          onDelete={onDelete}
          onClose={() => setDeleting(false)}
        >
          This can&apos;t be undone.
        </DeleteWindow>
      )}
    </>
  )
}
