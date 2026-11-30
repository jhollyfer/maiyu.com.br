import * as React from 'react'

/**
 * Whether the browser says it has a connection: `navigator.onLine` plus the `online` and `offline`
 * events on `window` (`useSyncExternalStore`: the value is an external store,
 * https://react.dev/reference/react/useSyncExternalStore). On the server and in the hydration
 * render it answers `true`, so the markup matches and the notice only appears after hydration.
 *
 * `onLine` only knows the device has no network, not that the API is up: a `true` is not a promise,
 * so a failed query still has its own error state (`DataState`, `LoadError`).
 */
export function useOfflineNoticeOnline(): boolean {
  return React.useSyncExternalStore(
    (onChange) => {
      window.addEventListener('online', onChange)
      window.addEventListener('offline', onChange)

      return () => {
        window.removeEventListener('online', onChange)
        window.removeEventListener('offline', onChange)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}
