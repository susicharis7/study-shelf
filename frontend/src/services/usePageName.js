import { useEffect } from 'react'

const APP = 'Study Shelf'

/** Shows which page is open in the browser tab. Without a name, only the name of the app. */
export function usePageName(name) {
  useEffect(() => {
    document.title = name && name !== APP ? `${name} · ${APP}` : APP
  }, [name])
}
