/** Shows only the number. Screen readers also hear what it counts. */
export default function NoteCount({ count }) {
  return (
    <span className="text-[0.8125rem] tabular-nums">
      {count}
      <span className="sr-only">{count === 1 ? ' note' : ' notes'}</span>
    </span>
  )
}
