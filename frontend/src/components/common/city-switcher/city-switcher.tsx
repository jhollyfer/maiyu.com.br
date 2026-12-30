import { CrosshairIcon, MapPinIcon } from '@phosphor-icons/react'
import { useLocation, useRouter } from '@tanstack/react-router'
import * as React from 'react'

import { Button } from '#/components/ui/button'
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectValue,
  SelectItem,
} from '#/components/ui/select'
import { useLocateCity } from '#/hooks/use-locate-city'
import { CityCookie } from '#/lib/city-cookie'
import { CityPath } from '#/lib/city-path'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

import {
  CitySwitcherContext,
  useCitySwitcherContext,
} from './city-switcher-context'
import type { CitySwitcherCity } from './city-switcher-context'

type CitySwitcherProps = React.ComponentProps<'div'> & {
  /** The cities to offer, from the project's query of `GET /storefront/cities`. */
  readonly cities: ReadonlyArray<CitySwitcherCity>
}

/**
 * The city switcher (DECISIONS.md #390, #845), the pair of `LocaleSwitcher` for the segment after the
 * language. The root only holds the state the parts share; the screen composes the ones it wants:
 * `CitySwitcherSelect` is the control, `CitySwitcherLocate` is the opt-in "usar minha localização"
 * and `CitySwitcherNotice` is the quiet line for a refusal. Leaving `CitySwitcherLocate` out is what
 * turns the geolocation off (no prop, `frontend.md` §6.1).
 *
 * No state about the city of its own: the value is the city of the URL (`CityPath.slugOf`) and a
 * switch navigates to the same page in the other city, so the link stays shareable and the server
 * renders the right city. The switch also writes the cookie that `CityEntry` reads, so the next
 * visit to `/` opens on this city. The cities come by prop: the kit does no I/O of the project.
 */
export function CitySwitcher({
  cities,
  className,
  children,
  ...props
}: CitySwitcherProps): React.JSX.Element {
  const router = useRouter()
  const pathname = useLocation({ select: (location) => location.pathname })
  const current = CityPath.slugOf(pathname) ?? ''

  const choose = React.useCallback(
    (slug: string): void => {
      if (!slug || slug === current) return

      CityCookie.write(slug)
      void router.navigate({ href: CityPath.switchTo(pathname, slug) })
    },
    [router, pathname, current],
  )
  const locator = useLocateCity({ cities, onPick: choose })

  return (
    <CitySwitcherContext.Provider value={{ cities, current, choose, locator }}>
      <div
        data-slot="city-switcher"
        className={cn('flex flex-wrap items-center gap-2', className)}
        {...props}
      >
        {children}
      </div>
    </CitySwitcherContext.Provider>
  )
}

/** The list of cities, a Base UI Select with the map pin before it. */
export function CitySwitcherSelect({
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof SelectTrigger>,
  'value' | 'onChange' | 'children'
>): React.JSX.Element {
  const { cities, current, choose } =
    useCitySwitcherContext('CitySwitcherSelect')

  return (
    <div className="flex items-center gap-2">
      <MapPinIcon aria-hidden className="size-4 text-muted-foreground" />
      <Select
        items={cities.map((city) => ({ value: city.slug, label: city.name }))}
        value={current}
        onValueChange={(value) => {
          if (value) choose(value)
        }}
      >
        <SelectTrigger
          aria-label={m.kit_city_switcher_label()}
          className={className}
          {...props}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {cities.map((city) => (
            <SelectItem key={city.slug} value={city.slug}>
              {city.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/**
 * "Usar minha localização": the only thing that asks the browser for the position, and only on the
 * click (the permission prompt is the reading's, never the page's). It goes to the nearest city by
 * the centre of each one; a refusal or an error keeps the current city and `CitySwitcherNotice`
 * says so. Nothing is stored but the city, in the cookie of the switch.
 */
export function CitySwitcherLocate({
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Button>,
  'onClick' | 'children'
>): React.JSX.Element {
  const { locator } = useCitySwitcherContext('CitySwitcherLocate')
  let label = m.kit_city_locate()
  if (locator.locating) label = m.kit_city_locating()

  return (
    <Button
      type="button"
      variant="outline"
      className={className}
      disabled={locator.locating}
      onClick={() => {
        void locator.locate()
      }}
      {...props}
    >
      <CrosshairIcon />
      {label}
    </Button>
  )
}

/**
 * The quiet line after a refused or failed reading. A status region the screen reader announces
 * without taking focus; it is not an alert, because the current city is still there and the person
 * can pick another by hand. It stays in the DOM while empty (a live region has to exist before its
 * text does) and takes no room: `sr-only` until there is something to say.
 */
export function CitySwitcherNotice({
  className,
  ...props
}: Omit<React.ComponentProps<'p'>, 'children'>): React.JSX.Element {
  const { locator } = useCitySwitcherContext('CitySwitcherNotice')

  return (
    <p
      role="status"
      data-slot="city-switcher-notice"
      className={cn(
        locator.notice !== null &&
          'w-full text-supporting text-muted-foreground',
        locator.notice === null && 'sr-only',
        className,
      )}
      {...props}
    >
      {locator.notice}
    </p>
  )
}
