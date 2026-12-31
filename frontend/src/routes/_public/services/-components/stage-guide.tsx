import { Tabs } from '@base-ui/react/tabs'
import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { CONTACT_STAGE_LABELS } from '#/lib/labels'
import { m } from '#/paraglide/messages'
import { CONTACT_STAGE, CONTACT_STAGES, type ContactStage } from '@maiyu/shared'

import { CONTACT_SECTION_ID } from '../../-components/contact/contact-section'

const GUIDES = {
  idea: m.stage_idea_guide,
  for_organization: m.stage_organization_guide,
  existing_system: m.stage_existing_guide,
} satisfies Record<ContactStage, () => string>

/**
 * Exploring the prompts must not change an answer already typed into the form.
 * The kit root only sets data-orientation. Base UI needs the orientation prop
 * to expose the vertical list and handle ArrowUp and ArrowDown.
 * _doc-lib/base-ui.md#react/components/tabs https://base-ui.com/react/components/tabs.md
 * _doc-lib/shadcn.md#tabs https://ui.shadcn.com/docs/components/base/tabs.md
 */
export function StageGuide(): React.JSX.Element {
  return (
    <section
      id="etapa"
      aria-labelledby="stage-title"
      className="scroll-mt-24 mx-auto max-w-page px-4 pb-section md:px-8"
    >
      <h2 id="stage-title" className="section-title text-h2 font-extrabold">
        {m.stage_title()}
      </h2>
      <Tabs.Root
        data-slot="tabs"
        orientation="vertical"
        defaultValue={CONTACT_STAGE.IDEA}
        className="group/tabs mt-7 flex flex-col gap-5 md:flex-row md:items-center lg:gap-14"
      >
        <TabsList
          aria-labelledby="stage-title"
          className="w-full shrink-0 md:w-2/5"
        >
          {CONTACT_STAGES.map((id) => (
            <TabsTrigger
              key={id}
              value={id}
              className="flex-none px-4 py-3 text-left text-base whitespace-normal text-foreground data-active:font-bold data-active:underline data-active:underline-offset-4"
            >
              {CONTACT_STAGE_LABELS[id]()}
            </TabsTrigger>
          ))}
        </TabsList>
        {CONTACT_STAGES.map((id) => (
          <TabsContent value={id} key={id} className="min-w-0 focus-ring">
            <Card className="items-start bg-tint-mint p-6 md:p-8">
              <p className="max-w-[48ch] text-body-lg">{GUIDES[id]()}</p>
              <a
                href={'#'.concat(CONTACT_SECTION_ID)}
                className={buttonVariants({
                  variant: 'outline',
                  size: 'lg',
                  className: 'hero-action',
                })}
              >
                {m.home_service_cta()}
              </a>
            </Card>
          </TabsContent>
        ))}
      </Tabs.Root>
    </section>
  )
}
