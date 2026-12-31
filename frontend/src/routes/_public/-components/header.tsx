import { ListIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { LocaleSwitcher } from '#/components/common/locale-switcher/locale-switcher'
import { ThemeToggle } from '#/components/common/theme/theme-toggle'
import { Button, buttonVariants } from '#/components/ui/button'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '#/components/ui/navigation-menu'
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
 * The floating header.
 *
 * Transparent at the top, and it gains a background and a line underneath when the page scrolls:
 * a newspaper bar that follows the reading without covering the cover on arrival. The state
 * comes from `useScrolled`, and the drawing of each state lives in `data-[scrolled=true]:`
 * classes, with no ternary.
 *
 * `NavigationMenu` on the bar and `Sheet` on the phone, as in academy: both primitives
 * already bring a focus trap, `Esc`, `aria-expanded` and scroll lock, which is what the old
 * site's hand-written overlay did by halves.
 */
export function Header(): React.JSX.Element {
  const scrolled = useScrolled(24)

  return (
    <header
      data-slot="site-header"
      data-scrolled={scrolled}
      className="fixed inset-x-0 z-50 mx-auto max-w-page px-3 md:px-6"
    >
      <div
        className={cn(
          'mx-auto grid h-14 grid-cols-[1fr_auto] items-center gap-2 border border-transparent px-1 sm:px-3 md:px-5 lg:grid-cols-[auto_1fr_auto] transition-colors motion-reduce:transition-none',
          scrolled &&
            'border-border bg-surface/90 shadow-header backdrop-blur-xl',
        )}
      >
        <Link
          to="/"
          aria-label={m.a11y_home()}
          className="flex items-center gap-2 justify-self-start py-2"
        >
          <BrandMark />
        </Link>

        <NavigationMenu
          aria-label={m.a11y_main_nav()}
          className="hidden flex-none lg:flex lg:pl-10"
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
                <ul className="grid w-80 max-h-[calc(100dvh-6rem)] gap-1 overflow-y-auto overscroll-contain p-2">
                  {SERVICES.map((service) => (
                    <li key={service.id}>
                      <NavigationMenuLink
                        render={<ServiceLink service={service} />}
                        className="flex-col items-start gap-0.5 aria-[current=page]:bg-secondary aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                      >
                        <span className="font-medium">{service.name()}</span>
                        <span className="text-small text-muted-foreground">
                          {service.summary()}
                        </span>
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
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
              'min-h-11 bg-brand-green px-3 text-navy hover:bg-brand-blue aria-[current=page]:ring-2 aria-[current=page]:ring-ring',
            )}
          >
            {CONTACT_LINK.label()}
          </Link>
          <MobileMenu />
        </div>
      </div>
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
          <p className="pt-6 pb-2 text-small font-semibold text-muted-foreground">
            {m.nav_services()}
          </p>
          {SERVICES.map((service) => (
            <SheetClose
              key={service.id}
              nativeButton={false}
              render={
                <ServiceLink
                  service={service}
                  className="flex min-h-12 items-center px-3 text-body-lg hover:bg-muted aria-[current=page]:bg-secondary aria-[current=page]:font-bold"
                >
                  {service.name()}
                </ServiceLink>
              }
            />
          ))}
          <div className="h-4" />
          {MOBILE_NAVIGATION.map((item) => (
            <SheetClose
              key={item.to}
              nativeButton={false}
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
