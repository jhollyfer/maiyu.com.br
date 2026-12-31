import { ListIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { LocaleSwitcher } from '#/components/common/locale-switcher/locale-switcher'
import { ThemeToggle } from '#/components/common/theme/theme-toggle'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '#/components/ui/accordion'
import { Button, buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '#/components/ui/navigation-menu'
import { ScrollArea } from '#/components/ui/scroll-area'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '#/components/ui/sheet'
import { cn } from '#/lib/cn'
import { SERVICES } from '#/lib/services'
import { SITE_TITLE } from '#/lib/site'
import { m } from '#/paraglide/messages'

import { ServiceLink } from './landing/service-link'
import { CONTACT_LINK, MOBILE_NAVIGATION, NAVIGATION } from './menu'
import { navLinkVariants } from './nav-link'
import { useScrolled } from './use-scrolled'

/**
 * The floating bar keeps the default Card radius. The links keep their own focus rings.
 * _doc-lib/shadcn.md#navigation-menu https://ui.shadcn.com/docs/components/base/navigation-menu.md
 * _doc-lib/shadcn.md#sheet https://ui.shadcn.com/docs/components/base/sheet.md
 */
export function Header(): React.JSX.Element {
  const scrolled = useScrolled(24)

  return (
    <header
      data-slot="site-header"
      data-scrolled={scrolled}
      className="fixed inset-x-0 z-50 mx-auto max-w-page px-3 md:px-6"
    >
      <Card
        className={cn(
          'grid h-16 w-full grid-cols-[1fr_auto] items-center gap-1 overflow-visible border bg-surface/95 py-0 pr-2 pl-3 text-body shadow-sm ring-0 transition-colors motion-reduce:transition-none sm:pr-3 sm:pl-6 lg:grid-cols-[auto_1fr_auto]',
          scrolled &&
            'border-input bg-surface/90 shadow-header backdrop-blur-xl',
        )}
      >
        <Link
          to="/"
          aria-label={m.a11y_home()}
          className="flex min-h-11 min-w-11 items-center justify-self-start max-[360px]:[&_[data-slot=brand-mark-name]]:hidden"
        >
          <BrandMark />
        </Link>

        <NavigationMenu
          aria-label={m.a11y_main_nav()}
          align="center"
          className="hidden flex-none justify-self-center lg:flex"
        >
          <NavigationMenuList className="gap-1">
            <NavigationMenuItem>
              <NavigationMenuTrigger
                className={cn(
                  navLinkVariants({ tone: 'bar' }),
                  'bg-transparent',
                )}
              >
                {m.nav_services()}
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <ScrollArea className="w-[min(54rem,90vw)] [&_[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-7rem)] [&_[data-slot=scroll-area-viewport]]:overscroll-contain">
                  <ul className="grid grid-cols-3 gap-2 p-3">
                    {SERVICES.map((service) => (
                      <li key={service.id}>
                        <NavigationMenuLink
                          render={<ServiceLink service={service} />}
                          className="h-full flex-col items-start gap-1 p-4 aria-[current=page]:bg-secondary aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                        >
                          <span className="text-base font-bold">
                            {service.name()}
                          </span>
                          <span className="text-small text-muted-foreground">
                            {service.summary()}
                          </span>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </NavigationMenuContent>
            </NavigationMenuItem>
            {NAVIGATION.map((item) => (
              <NavigationMenuItem key={item.to}>
                <NavigationMenuLink
                  className={navLinkVariants({ tone: 'bar' })}
                  render={<Link to={item.to} />}
                >
                  {item.label()}
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex items-center gap-1.5 justify-self-end">
          <div className="hidden md:block">
            <LocaleSwitcher className="size-11" />
          </div>
          <ThemeToggle className="hidden size-11 md:inline-flex" />
          <Link
            to={CONTACT_LINK.to}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-11 px-3 aria-[current=page]:ring-2 aria-[current=page]:ring-ring',
            )}
          >
            {CONTACT_LINK.label()}
          </Link>
          <MobileMenu />
        </div>
      </Card>
    </header>
  )
}

/**
 * The phone menu.
 *
 * A top panel, filling the screen, and not academy's side one: it is the design of the live
 * site, with the destinations in large headings, and a narrow side panel would squeeze them
 * into two lines.
 *
 * Each link closes the panel with `SheetClose render={<Link />}`, and not with an
 * `onClick` that touches state: navigation and closing come from the same click, and the
 * component stays uncontrolled.
 */
function MobileMenu(): React.JSX.Element {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="lg:hidden"
            aria-label={m.a11y_open_menu()}
          >
            <ListIcon />
          </Button>
        }
      />
      <SheetContent
        side="top"
        className="mobile-navigation data-[side=top]:h-dvh overflow-y-auto overscroll-contain bg-background px-4"
      >
        {/*
          Title and description always, as the Sheet pattern asks: it is what the screen
          reader announces on opening. Here both are only for it, because the brand
          is already in the header right above.
        */}
        <SheetHeader className="sr-only">
          <SheetTitle>{SITE_TITLE}</SheetTitle>
          <SheetDescription>{m.a11y_main_nav()}</SheetDescription>
        </SheetHeader>

        <nav
          aria-label={m.a11y_main_nav()}
          className="grid min-h-0 flex-1 auto-rows-min overflow-y-auto overscroll-contain"
        >
          <BrandMark className="mb-6" />
          <Accordion defaultValue={['services']}>
            <AccordionItem value="services">
              <AccordionTrigger className="min-h-12 items-center px-3 text-h4 font-semibold">
                {m.nav_services()}
              </AccordionTrigger>
              <AccordionContent>
                {SERVICES.map((service) => (
                  <SheetClose
                    key={service.id}
                    nativeButton={false}
                    role="link"
                    render={
                      <ServiceLink
                        service={service}
                        className={cn(
                          buttonVariants({ variant: 'ghost' }),
                          'h-auto min-h-12 w-full justify-start px-3 text-left text-base whitespace-normal aria-[current=page]:bg-secondary aria-[current=page]:font-bold aria-[current=page]:underline',
                        )}
                      >
                        {service.name()}
                      </ServiceLink>
                    }
                  />
                ))}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          {MOBILE_NAVIGATION.map((item) => (
            <SheetClose
              key={item.to}
              nativeButton={false}
              role="link"
              render={
                <Link
                  to={item.to}
                  className={navLinkVariants({ tone: 'sheet' })}
                >
                  {item.label()}
                </Link>
              }
            />
          ))}
        </nav>

        <SheetFooter className="flex-row items-center justify-between gap-4 px-0">
          <div className="flex items-center gap-2">
            <LocaleSwitcher className="size-11" />
            <ThemeToggle className="size-11" />
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
