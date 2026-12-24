import PageHeader from '../../components/page-header/PageHeader'

export default function NotesPage() {
  return (
    <>
      <PageHeader title="All notes" />
      <div className="mx-auto max-w-90 pt-20 text-center">
        <p className="text-lg font-semibold">Your shelf is empty</p>
        <p className="mb-6 text-muted">Your notes will appear here.</p>
        <div className="h-2.5 rounded-b-[3px] bg-wood" />
      </div>
    </>
  )
}
