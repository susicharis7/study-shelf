import { useLogin } from './login'

/**
 * Unsaved text of the note forms: `new` for a new note, and the ID for an existing one.
 * It is only in memory, and only for the student who wrote it.
 */
let drafts = {}
let owner = null

export const getDraft = (form) => drafts[form]

export function keepDraft(form, draft) {
  owner = useLogin.getState().user.id
  drafts[form] = draft
}

export function dropDraft(form) {
  delete drafts[form]
}

export function dropAllDrafts() {
  drafts = {}
}

// After an expired login, the same student finds the text again. **Log out** removes it.
useLogin.subscribe(({ user, forgetPage }) => {
  if (user ? user.id !== owner : forgetPage) dropAllDrafts()
})

// Closing or reloading the tab would lose the text, so the browser asks first.
window.addEventListener('beforeunload', (event) => {
  if (Object.keys(drafts).length > 0) event.preventDefault()
})
