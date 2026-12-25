import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { enGB } from 'react-day-picker/locale/en-GB'
import { toDate, toDay } from '../../services/days'
import Button from '../button/Button'

const MONTH_BUTTON = 'grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-sand'
const LOOKS = {
  // The buttons are left and right of the month, and the days are below all three.
  month: 'grid grid-cols-[2.75rem_1fr_2.75rem] items-center',
  month_caption: 'text-center font-bold',
  button_previous: MONTH_BUTTON,
  button_next: MONTH_BUTTON,
  month_grid: 'col-span-3 w-full table-fixed border-collapse',
  weekday: 'h-8 p-0 text-[0.8125rem] font-semibold text-muted',
  week: 'h-11',
  day: 'group p-0 text-center',
  day_button:
    'h-11 w-full cursor-pointer rounded-full hover:bg-sand group-data-selected:bg-red group-data-selected:font-bold group-data-selected:text-white group-data-today:font-bold group-not-data-selected:group-data-today:text-red',
}

const Chevron = ({ orientation }) =>
  orientation === 'left' ? <ChevronLeft size={20} /> : <ChevronRight size={20} />

/** Days are texts such as "2026-12-26". `onChoose` gets a day, or null for **Clear**. */
export default function Calendar({ day, onChoose }) {
  const chosen = day ? toDate(day) : undefined

  return (
    <div
      role="dialog"
      aria-label="Choose a date"
      className="absolute right-0 bottom-[calc(100%+0.375rem)] z-10 w-83 max-w-full rounded-xl bg-white p-3 shadow-2xl"
    >
      <DayPicker
        mode="single"
        required
        autoFocus
        fixedWeeks
        navLayout="around"
        locale={enGB}
        defaultMonth={chosen}
        selected={chosen}
        onSelect={(date) => onChoose(toDay(date))}
        classNames={LOOKS}
        components={{ Chevron }}
      />
      <div className="flex justify-between">
        <Button look="text" onClick={() => onChoose(toDay(new Date()))}>
          Today
        </Button>
        <Button look="text" onClick={() => onChoose(null)}>
          Clear
        </Button>
      </div>
    </div>
  )
}
