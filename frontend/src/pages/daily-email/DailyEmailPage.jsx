import { useEffect, useRef } from 'react'
import Button from '../../components/button/Button'
import PageHeader from '../../components/page-header/PageHeader'
import Switch from '../../components/switch/Switch'
import { UNREACHABLE } from '../../services/api'
import { useLogin } from '../../stores/login'
import { useDailyEmail } from './useDailyEmail'

const PART = 'border-t border-sand p-4'
const ERROR = 'font-semibold text-red'
const ONE_STEP = <strong>One step left.</strong>

/** What happened to the link, until the address is confirmed. */
function LinkStatus({ link, email, onSend }) {
  const button = { sending: 'Sending…', failed: 'Try again' }[link] ?? 'Send again'

  return (
    <div className={`${PART} flex flex-wrap items-center gap-x-4 gap-y-2.5`}>
      <p className="min-w-0 flex-[1_1_18rem] wrap-anywhere">
        {link === 'sending' && `Sending a link to ${email}…`}
        {link === 'failed' && (
          <span className={ERROR}>We couldn&apos;t send the email. Please try again.</span>
        )}
        {link === 'noneLeft' && (
          <>
            {ONE_STEP} We&apos;ve sent 3 links to {email} today. Open the newest one, or get another
            one tomorrow.
          </>
        )}
        {link === 'sent' && (
          <>
            {ONE_STEP} Open the link we sent to {email}. It works for 24 hours.
          </>
        )}
        {link === 'earlier' && (
          <>
            {ONE_STEP} Open the link in our email to {email}. No email, or is it older than 24 hours?
            Send it again.
          </>
        )}
      </p>
      {link !== 'noneLeft' && (
        <Button look="quiet" onClick={onSend} aria-disabled={link === 'sending'}>
          {button}
        </Button>
      )}
    </div>
  )
}

function Card({ on, saving, notSaved, waiting, link, turn, sendLink }) {
  const email = useLogin((login) => login.user.email)
  const card = useRef(null)
  const hasButton = waiting && link !== 'noneLeft'
  const hadButton = useRef(hasButton)

  // When the button for the link goes away, the keyboard continues at the switch.
  useEffect(() => {
    if (hadButton.current && !hasButton && document.activeElement === document.body) {
      card.current.querySelector('[role="switch"]').focus()
    }
    hadButton.current = hasButton
  }, [hasButton])

  return (
    <div ref={card} className="max-w-180 rounded-lg bg-white shadow-md shadow-wood/10">
      <div className="flex items-center gap-4 px-4 py-3.5">
        <div className="min-w-0 flex-1 wrap-anywhere">
          <label htmlFor="daily-email" className="cursor-pointer font-semibold">
            Send me a daily review email
          </label>
          <p id="daily-email-when" className="text-sm text-muted">
            Every morning at 08:00, to {email}
          </p>
        </div>
        <Switch
          id="daily-email"
          aria-describedby="daily-email-when"
          on={on}
          aria-disabled={saving}
          onClick={() => turn(!on)}
        />
      </div>
      {/* Always there, because screen readers only read what changes inside it. */}
      <div aria-live="polite">
        {notSaved && <p className={`${PART} ${ERROR}`}>Your change wasn&apos;t saved. {UNREACHABLE}</p>}
        {waiting && <LinkStatus link={link} email={email} onSend={sendLink} />}
      </div>
    </div>
  )
}

export default function DailyEmailPage() {
  const { status, tryAgain, ...dailyEmail } = useDailyEmail()

  return (
    <>
      <PageHeader title="Daily email" />
      <p className="mb-4.5 max-w-180 text-muted">
        An email with your notes that are overdue or due in the next 3 days. On days without such
        notes, you get no email.
      </p>
      {status === 'loading' && <p className="text-muted">Loading your setting…</p>}
      {status === 'failed' && (
        <div role="alert" className="grid justify-items-start gap-4">
          <p>{UNREACHABLE}</p>
          <Button onClick={tryAgain}>Try again</Button>
        </div>
      )}
      {status === 'ready' && <Card {...dailyEmail} />}
    </>
  )
}
