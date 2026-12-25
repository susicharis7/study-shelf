import { ChevronDown } from 'lucide-react'
import Labelled from '../field/Labelled'

/** A labelled list to choose from. `children` are its options. */
export default function Select({ label, error, ...props }) {
  return (
    <Labelled label={label} error={error}>
      {({ className, ...field }) => (
        <div className="relative">
          <select
            className={`${className} min-h-11 cursor-pointer appearance-none truncate pr-11`}
            {...field}
            {...props}
          />
          <ChevronDown
            size={20}
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
          />
        </div>
      )}
    </Labelled>
  )
}
