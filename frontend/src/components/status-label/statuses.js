import { Circle, CircleCheck, CircleDashed } from 'lucide-react'

/** Every status of a note, in the order a student goes through them. */
export const STATUSES = {
  to_study: { name: 'To study', Icon: Circle, look: 'bg-to-study text-to-study-text' },
  in_progress: {
    name: 'In progress',
    Icon: CircleDashed,
    look: 'bg-in-progress text-in-progress-text',
  },
  done: { name: 'Done', Icon: CircleCheck, look: 'bg-done text-done-text' },
}
