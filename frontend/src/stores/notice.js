import { create } from 'zustand'

/** A short message such as "Note saved". The next page shows it. */
export const useNotice = create(() => ({ text: '' }))

export const say = (text) => useNotice.setState({ text })
