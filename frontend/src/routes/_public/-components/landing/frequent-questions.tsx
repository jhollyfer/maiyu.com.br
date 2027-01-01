import type * as React from 'react'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '#/components/ui/accordion'
import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { cn } from '#/lib/cn'
import type { ServiceId } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { CONTACT_SECTION_ID } from '../contact/contact-section'

type Topic = 'home' | 'contact' | ServiceId
type Question = readonly [question: () => string, answer: () => string]

const SERVICE_QUESTIONS = {
  custom_system: [m.faq_custom_q, m.faq_custom_a],
  mvp: [m.faq_mvp_q, m.faq_mvp_a],
  app: [m.faq_app_q, m.faq_app_a],
  integration: [m.faq_integration_q, m.faq_integration_a],
  hosting: [m.faq_hosting_q, m.faq_hosting_a],
  ai: [m.faq_ai_q, m.faq_ai_a],
} satisfies Record<ServiceId, Question>

function questionsFor(topic: Topic): readonly Question[] {
  if (topic === 'contact') {
    return [
      [
        m.faq_budget_q,
        () => m.faq_budget_a({ option: m.contact_budget_unsure() }),
      ],
      [m.faq_phone_q, m.faq_phone_a],
      [m.faq_reply_q, m.faq_reply_a],
    ]
  }

  if (topic === 'home') {
    return [
      [m.faq_start_q, () => m.faq_start_a({ option: m.contact_type_unsure() })],
      [m.faq_existing_q, m.faq_existing_a],
      [m.faq_hosting_q, m.faq_hosting_a],
    ]
  }

  return [
    SERVICE_QUESTIONS[topic],
    [m.faq_scope_q, m.faq_scope_a],
    [m.faq_validation_q, m.faq_validation_a],
  ]
}

/**
 * Keep the kit's single, initially closed accordion. Each service starts fresh
 * when the router reuses the page for another slug.
 * _doc-lib/shadcn.md#accordion https://ui.shadcn.com/docs/components/base/accordion.md
 * _doc-lib/base-ui.md#react/components/accordion https://base-ui.com/react/components/accordion.md
 */
export function FrequentQuestions({
  topic,
}: Readonly<{ topic: Topic }>): React.JSX.Element {
  return (
    <section
      data-slot="frequent-questions"
      aria-labelledby="questions-title"
      className={cn(
        'mx-auto grid max-w-page gap-8 px-4 pb-section md:grid-cols-5 md:px-8 lg:gap-14',
        topic !== 'home' && 'pt-section',
      )}
    >
      <div className="min-w-0 md:col-span-2">
        <h2
          id="questions-title"
          className="section-title text-h2 font-extrabold text-balance"
        >
          {m.faq_title()}
        </h2>
        <p className="mt-4 mb-6 max-w-prose text-body text-muted-foreground">
          {m.faq_lead()}
        </p>
        <a
          href={'#'.concat(CONTACT_SECTION_ID)}
          className={buttonVariants({
            variant: 'outline',
            size: 'lg',
            className: 'hero-action',
          })}
        >
          {m.faq_cta()}
        </a>
      </div>
      <Accordion key={topic} className="min-w-0 gap-3 md:col-span-3">
        {questionsFor(topic).map(([question, answer]) => (
          <AccordionItem key={question()} className="not-last:border-0">
            <Card className="gap-0 bg-tint-mint p-1">
              <AccordionTrigger className="min-h-12 items-center gap-4 p-4 text-body-lg font-semibold motion-reduce:transition-none">
                {question()}
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 text-body">
                <p className="max-w-prose">{answer()}</p>
              </AccordionContent>
            </Card>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
