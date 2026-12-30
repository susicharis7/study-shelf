import { useEffect } from 'react'
import { useLogin } from './login'

/**
 * Runs `load` when the student comes back to this tab or window: something may have changed in
 * another one. It must be the same function on every render.
 */
export function useComeBack(load) {
  const refresh = useLogin((login) => login.refresh)

  useEffect(() => {
    const comeBack = async () => {
      // Not at the same time: the answer could already be the one of another user.
      if (await refresh()) load()
    }
    window.addEventListener('focus', comeBack)
    document.addEventListener('visibilitychange', comeBack)
    return () => {
      window.removeEventListener('focus', comeBack)
      document.removeEventListener('visibilitychange', comeBack)
    }
  }, [refresh, load])
}
