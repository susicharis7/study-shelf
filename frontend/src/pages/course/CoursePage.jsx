import { Link, useParams } from 'react-router'
import Message from '../../components/message/Message'
import PageHeader from '../../components/page-header/PageHeader'
import ShelfStatus from '../../components/shelf-status/ShelfStatus'
import { useShelf } from '../../stores/shelf'

export default function CoursePage() {
  const { id } = useParams()
  const status = useShelf((shelf) => shelf.status)
  const course = useShelf((shelf) => shelf.courses.find((one) => String(one.id) === id))

  if (status !== 'ready') {
    return (
      <>
        <PageHeader title="Course" />
        <ShelfStatus />
      </>
    )
  }
  if (!course) {
    return (
      <>
        <PageHeader title="Course not found" />
        <Message title="This course doesn't exist" text="It may have been deleted.">
          <Link to="/" className="font-semibold text-red underline">
            All notes
          </Link>
        </Message>
      </>
    )
  }
  return (
    <>
      <PageHeader title={course.name} />
      <Message title="Notes are coming soon" text="The notes of this course will appear here." />
    </>
  )
}
