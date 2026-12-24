import type * as React from 'react'

/** How many closing words of a title carry the marker. */
const MARKED_WORDS = 2

/**
 * A title with its last words on the marker (`marca`), the highlight ClickSoft puts on the end
 * of the headline, here in the theme's green. Short titles are marked whole.
 */
export function MarkedTitle({ text }: { text: string }): React.JSX.Element {
  const words = text.split(' ')
  const split = Math.max(0, words.length - MARKED_WORDS)

  return (
    <>
      {words.slice(0, split).join(' ')}
      {split > 0 && ' '}
      <mark className="marca">{words.slice(split).join(' ')}</mark>
    </>
  )
}
