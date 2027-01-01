import * as React from 'react'

/**
 * Whether the page has already scrolled past `offset`.
 *
 * Scrolling adds a small shadow and softens the content behind the floating bar.
 *
 * `useSyncExternalStore` and not `useState` + `useEffect`: the server snapshot is
 * explicitly `false`, and that is what avoids the first frame with the
 * background drawn before the browser knows where the page is.
 */
export function useScrolled(offset: number): boolean {
  const subscribe = React.useCallback((listener: () => void) => {
    window.addEventListener('scroll', listener, { passive: true })

    return () => window.removeEventListener('scroll', listener)
  }, [])

  const getSnapshot = React.useCallback(() => window.scrollY > offset, [offset])

  return React.useSyncExternalStore(subscribe, getSnapshot, () => false)
}
