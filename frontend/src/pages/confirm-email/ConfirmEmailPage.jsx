import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Button from '../../components/button/Button'
import Logo from '../../components/logo/Logo'
import { confirmEmail, UNREACHABLE } from '../../services/api'
import { usePageName } from '../../services/usePageName'

const TITLES = {
  ask: 'Confirm your email',
  confirmed: 'Your address is confirmed',
  tooOld: "This link doesn't work any more",
}

function Confirm({ token }) {
  const [step, setStep] = useState(token ? 'ask' : 'tooOld')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const title = useRef(null)
  const firstStep = useRef(step)
  usePageName(TITLES[step])

  // The button is gone after it worked, so the keyboard and screen readers continue at the title.
  useEffect(() => {
    if (step !== firstStep.current) title.current.focus()
  }, [step])

  // Only the button confirms the address, because some mail programs open links on their own.
  async function confirm() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await confirmEmail(token)
      setStep('confirmed')
    } catch (error) {
      if (error.status === 422) setStep('tooOld')
      else setFailed(true)
    }
    setBusy(false)
  }

  return (
    <>
      <h1
        ref={title}
        tabIndex={-1}
        className="mt-5.5 mb-2 text-[1.625rem] leading-tight font-bold tracking-tight outline-none"
      >
        {TITLES[step]}
      </h1>
      {step === 'ask' && (
        <>
          <p>
            Study Shelf will email this address at 08:00 on days when you have notes to review. You
            can turn it off at any time.
          </p>
          {failed && (
            <p role="alert" className="mt-4 font-semibold text-red">
              {UNREACHABLE}
            </p>
          )}
          <div className="mt-5.5 mb-3.5 grid">
            <Button onClick={confirm} aria-disabled={busy}>
              {busy ? 'Confirming…' : 'Confirm this address'}
            </Button>
          </div>
          <p className="text-sm text-muted">
            You didn&apos;t ask for this? Close this page and nothing will be sent.
          </p>
        </>
      )}
      {step === 'confirmed' && (
        <>
          <p>
            With the daily email on, you get an email at 08:00 on days when you have notes to review.
          </p>
          <div className="mt-5.5 grid">
            <Button to="/">Open Study Shelf</Button>
          </div>
        </>
      )}
      {step === 'tooOld' && (
        <>
          <p>
            A link works for 24 hours. You can get a new one on the page <strong>Daily email</strong>.
          </p>
          <div className="mt-5.5 grid">
            <Button to="/daily-email">Open Daily email</Button>
          </div>
        </>
      )}
    </>
  )
}

/** The page behind the link in the email. It works without a login, also on another device. */
export default function ConfirmEmailPage() {
  // After the #, the text is never sent to a server when the page opens.
  const token = useLocation().hash.slice(1)

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-110 rounded-xl bg-white p-7 shadow-md shadow-wood/10">
        <Logo />
        {/* `key` starts afresh when another link opens in the same tab. */}
        <Confirm key={token} token={token} />
      </div>
    </main>
  )
}
