import { useHydrated, useLocation } from '@tanstack/react-router'
import * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { cn } from '#/lib/cn'
import { SERVICES, serviceAnchor } from '#/lib/services'
import type { Service } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { CONTACT_SECTION_ID } from '../contact/contact-section'
import { ScreenFigure } from './screen-figure'
import { ServiceLink } from './service-link'

/** The service the home opens on: the MVP, the one most visitors ask about. */
const OPENING_SERVICE = 'mvp'

/**
 * The dominant element of a panel: the real screen, or, for a service with no screen to show, what
 * we do in large type in the same 1 px frame. Nothing is invented to fill the place.
 */
function PanelVisual({ service }: { service: Service }): React.JSX.Element {
  if (service.screen)
    return <ScreenFigure screen={service.screen} placement="lcp" />

  return (
    <div className="flex min-h-64 items-center border border-border bg-secondary p-8 md:p-12">
      <p className="max-w-[40ch] text-h3 text-balance">{service.offer()}</p>
    </div>
  )
}

/**
 * A service with its own page offers the page and its form with the type marked; one without a page
 * yet takes the visitor to the form right here, on the home.
 */
function PanelActions({ service }: { service: Service }): React.JSX.Element {
  if (!service.hasPage)
    return (
      <a
        href={'#'.concat(CONTACT_SECTION_ID)}
        className={buttonVariants({ variant: 'outline', size: 'lg' })}
      >
        {m.home_service_cta()}
      </a>
    )

  return (
    <>
      <ServiceLink
        service={service}
        hash={CONTACT_SECTION_ID}
        className={buttonVariants({ variant: 'outline', size: 'lg' })}
      >
        {m.home_service_cta()}
      </ServiceLink>
      <ServiceLink
        service={service}
        className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-highlight"
      >
        {m.home_service_link()}
        <span className="sr-only">: {service.name()}</span>
      </ServiceLink>
    </>
  )
}

function ServicePanel({ service }: { service: Service }): React.JSX.Element {
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-7">
        <PanelVisual service={service} />
      </div>
      <div className="lg:col-span-5">
        <h3 className="text-h3">{service.name()}</h3>
        <p className="mt-3 max-w-[60ch] text-body-lg">{service.summary()}</p>
        {service.example && (
          <p className="mt-4 max-w-[60ch] text-muted-foreground">
            <span className="font-semibold text-foreground">
              {m.home_service_example()}:
            </span>{' '}
            {service.example()}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <PanelActions service={service} />
        </div>
      </div>
    </div>
  )
}

/** The visitor's own pick, tied to the address it was made on. */
type TabChoice = Readonly<{ value: string; hash: string }>

/**
 * The open tab: the visitor's pick, else the service the address names (`/#servico-<slug>`, the
 * link of a service that has no page yet), else the MVP. The hash only counts after hydration,
 * because the server never receives it: reading it on the first render would draw a different tab
 * on each side. A pick made under another hash gives way to the new one, so a menu link to another
 * service opens it even on the home.
 */
function useOpenService(): Readonly<{
  current: string
  change: (next: string) => void
}> {
  const hash = useLocation({ select: (location) => location.hash })
  const hydrated = useHydrated()
  const [choice, setChoice] = React.useState<TabChoice | null>(null)

  let current: string = OPENING_SERVICE
  const named = SERVICES.find((service) => serviceAnchor(service) === hash)
  if (hydrated && named) current = named.id
  if (choice && choice.hash === hash) current = choice.value

  return { current, change: (next) => setChoice({ value: next, hash }) }
}

/**
 * The six services as WAI-ARIA tabs (Base UI `Tabs`: arrow keys move between tabs, `Tab` goes into
 * the panel; _doc-lib/base-ui.md#tabs, https://base-ui.com/react/components/tabs). Each panel has a
 * real screen when there is one. No autoplay: the visitor changes the tab.
 */
export function ServiceTabs({
  className,
}: {
  className?: string
}): React.JSX.Element {
  const value = useOpenService()

  return (
    <>
      {/*
        The places `/#servico-<slug>` scrolls to; the hash also opens that tab. Outside the
        `Tabs`, in a block with no height: inside, each one would take a `gap` of the column.
      */}
      <div className="h-0">
        {SERVICES.map((service) => (
          <span
            key={service.id}
            id={serviceAnchor(service)}
            className="block scroll-mt-32"
          />
        ))}
      </div>
      <Tabs
        data-slot="service-tabs"
        value={value.current}
        onValueChange={value.change}
        className={cn('gap-8', className)}
      >
        <TabsList
          variant="line"
          aria-label={m.home_services_title()}
          className="w-full flex-wrap justify-start gap-x-2 gap-y-3 border-b border-border pb-2 group-data-horizontal/tabs:h-auto"
        >
          {SERVICES.map((service) => (
            <TabsTrigger
              key={service.id}
              value={service.id}
              className="flex-none px-3 py-2.5 text-small"
            >
              {service.name()}
            </TabsTrigger>
          ))}
        </TabsList>
        {SERVICES.map((service) => (
          <TabsContent key={service.id} value={service.id}>
            <ServicePanel service={service} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
