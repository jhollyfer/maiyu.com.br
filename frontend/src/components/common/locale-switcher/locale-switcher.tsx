import { GlobeIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'
import { getLocale, isLocale, locales, setLocale } from '#/paraglide/runtime'
import type { Locale } from '#/paraglide/runtime'

/**
 * The name of each language in its own language, fixed and outside the messages: whoever does not
 * read the screen language must recognize theirs in the list, and translating the name
 * ("Spanish" on a Portuguese screen) hides exactly that clue. The
 * `satisfies` demands a name for any new language in `project.inlang/settings.json`.
 */
const LOCALE_NAMES = {
  'pt-BR': 'Português (Brasil)',
  es: 'Español',
  en: 'English',
} satisfies Record<Locale, string>

/**
 * The language selector, the twin of `ThemeToggle`: an icon button (the globe) that opens a menu with
 * the three languages, each by its own name (`LocaleMenuGroup`). Same trigger, same menu, same 44 px
 * target below `sm`, so the two preferences of the header read as one family.
 *
 * No state of its own: the value is the document's `getLocale()` and the switch is `setLocale`, which
 * updates the strategy and does a **document navigation** to the other language's URL. The server
 * renders the HTML in it, the `<html lang>` and the `head` along with it, and the client hydrates in
 * the same language (_doc-lib/paraglide.md#/basics, https://paraglidejs.com/basics and
 * https://paraglidejs.com/tanstack-start, "Locale switching"). `reload: false` would leave the URL and
 * the shell in the old language.
 */
export function LocaleSwitcher({
  className,
}: Readonly<{ className?: string }>): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="locale-switcher"
        data-test-id="locale-switcher"
        className={cn(
          'relative flex size-8 max-sm:size-11 items-center justify-center overflow-hidden rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
          className,
        )}
      >
        <span className="sr-only">{m.kit_locale_switcher_label()}</span>
        <GlobeIcon aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <LocaleMenuGroup />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The same choice as menu items, for a menu that already holds the account (the panel's account
 * menu below `sm`, where the header has no room for the select). Same names, same `setLocale`
 * document navigation as `LocaleSwitcher`.
 */
export function LocaleMenuGroup(): React.JSX.Element {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{m.kit_locale_switcher_label()}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={getLocale()}
        onValueChange={(next: string) => {
          if (isLocale(next)) void setLocale(next)
        }}
      >
        {locales.map((locale) => (
          <DropdownMenuRadioItem key={locale} value={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  )
}
