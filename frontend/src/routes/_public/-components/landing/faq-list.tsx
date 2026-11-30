import type * as React from 'react'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '#/components/ui/accordion'
import { cn } from '#/lib/cn'
import { FAQ } from '#/lib/faq'
import type { FaqId } from '#/lib/faq'

type FaqListProps = Readonly<{
  questions: ReadonlyArray<FaqId>
  className?: string
}>

/**
 * Questions as an accordion (Base UI: each trigger is a button with `aria-expanded`, `Enter` and
 * `Space` open it; _doc-lib/base-ui.md#accordion, https://base-ui.com/react/components/accordion).
 * Several can stay open, and the answer is in the HTML from the server, closed.
 */
export function FaqList({
  questions,
  className,
}: FaqListProps): React.JSX.Element {
  return (
    <Accordion
      data-slot="faq-list"
      multiple
      className={cn('border-y border-border', className)}
    >
      {questions.map((id) => (
        <AccordionItem key={id} value={id} className="border-border">
          <AccordionTrigger className="min-h-11 py-4 text-body font-semibold">
            {FAQ[id].question()}
          </AccordionTrigger>
          <AccordionContent className="max-w-[70ch] pb-4 text-body text-muted-foreground">
            {FAQ[id].answer()}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
