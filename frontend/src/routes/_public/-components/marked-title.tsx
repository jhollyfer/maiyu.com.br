import type * as React from 'react'

/** How many closing words of a title carry the marker. */
const MARKED_WORDS = 2

export function MarkedTitle({ text }: { text: string }): React.JSX.Element {
  const words = text.split(' ')
  const split = Math.max(0, words.length - MARKED_WORDS)

  return (
    <>
      {words.slice(0, split).join(' ')}
      {split > 0 && ' '}
      <mark className="bg-transparent text-headline">
        {words.slice(split).join(' ')}
      </mark>
    </>
  )
}
