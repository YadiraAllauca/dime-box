import { useCallback } from 'react'
import { useNavigate } from 'react-router'

/**
 * Go back inside the app. When the screen was opened directly (home-screen
 * shortcut, share target, deep link) there is no in-app history, so go Home
 * instead of leaving the app.
 */
export function useGoBack(): () => void {
  const navigate = useNavigate()
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate])
}
