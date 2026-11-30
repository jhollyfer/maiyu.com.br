import { createFileRoute } from '@tanstack/react-router'

import { FAQ, FAQ_GROUPS } from '#/lib/faq'
import { jsonLd, pageHead } from '#/lib/page-head'
import { faqPageJsonLd } from '#/lib/structured-data'
import { m } from '#/paraglide/messages'

/** The FAQ page: every question the site answers, grouped, with the `FAQPage` structured data. */
export const Route = createFileRoute('/_public/faq/')({
  head: () =>
    pageHead({
      pathname: '/faq',
      title: m.faq_page_title(),
      description: m.faq_meta_description(),
      structuredData: [
        jsonLd(
          faqPageJsonLd(
            FAQ_GROUPS.flatMap((group) =>
              group.questions.map((id) => ({
                question: FAQ[id].question(),
                answer: FAQ[id].answer(),
              })),
            ),
          ),
        ),
      ],
    }),
})
