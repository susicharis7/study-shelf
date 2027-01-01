import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import Labelled from '../field/Labelled'

/** A field for a password. The eye shows what is typed, and hides it again. */
export default function PasswordField({ label, hint, error, ...props }) {
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  const action = shown ? 'Hide password' : 'Show password'

  return (
    <Labelled label={label} hint={hint} error={error}>
      {({ className, ...field }) => (
        <div className="relative">
          <input
            type={shown ? 'text' : 'password'}
            // Phones and browsers must not change or check a password that is shown.
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            // Microsoft Edge would add an eye of its own.
            className={`${className} block min-h-11 pr-12 [&::-ms-reveal]:hidden`}
            {...field}
            {...props}
          />
          <button
            type="button"
            aria-label={action}
            title={action}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-lg text-muted hover:text-ink"
          >
            <Icon size={20} />
          </button>
        </div>
      )}
    </Labelled>
  )
}
