import * as React from 'react'

/**
 * Puts a class on `<body>` while the component is mounted, and takes it off on unmount.
 *
 * For what a piece must say about the whole document and cannot say from inside its own box: the phone's
 * save bar leaves the flow (`fixed`), so the room it takes belongs to the end of the page, after whatever
 * the project draws below the form. The class is written whole by the caller, so Tailwind finds it in
 * the source; it runs in an effect, so the server render is untouched (React is not covered by `_doc-lib`;
 * official page: https://react.dev/reference/react/useEffect, the effect is for a system outside React,
 * and `document.body` is one).
 */
export function useBodyClass(className: string): void {
  React.useEffect(() => {
    const tokens = className.split(' ').filter((token) => token !== '')
    document.body.classList.add(...tokens)

    return () => document.body.classList.remove(...tokens)
  }, [className])
}
