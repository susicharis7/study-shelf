import { create } from 'zustand'
import { useLogin } from './login'

/**
 * Unsaved text of the note forms: `new` for a new note, and the ID for an existing one.
 * It is only in memory, and only for the student who wrote it.
 * `saving` says which forms wait for an answer, also after the student left them.
 */
const NOTHING = { owner: null, drafts: {}, saving: {} }
export const useDrafts = create(() => NOTHING)

export const getDraft = (form) => useDrafts.getState().drafts[form]

export function keepDraft(form, draft) {
  const owner = useLogin.getState().user.id
  useDrafts.setState(({ drafts }) => ({ owner, drafts: { ...drafts, [form]: draft } }))
}

export function setSaving(form, value) {
  useDrafts.setState(({ saving }) => ({ saving: { ...saving, [form]: value } }))
}

export function dropDraft(form) {
  useDrafts.setState(({ drafts }) => ({ drafts: { ...drafts, [form]: undefined } }))
}

export function dropAllDrafts() {
  useDrafts.setState(NOTHING)
}

// After an expired login, the same student finds the text again. **Log out** removes it.
useLogin.subscribe(({ user, forgetPage }) => {
  if (user ? user.id !== useDrafts.getState().owner : forgetPage) dropAllDrafts()
})

// Closing or reloading the tab would lose the text, so the browser asks first.
window.addEventListener('beforeunload', (event) => {
  if (Object.values(useDrafts.getState().drafts).some(Boolean)) event.preventDefault()
})
