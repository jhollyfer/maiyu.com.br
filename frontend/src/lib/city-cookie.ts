import { createIsomorphicFn } from '@tanstack/react-start'

import { getThemeCookie } from '#/integrations/theme/get-theme'

const ONE_YEAR = 60 * 60 * 24 * 365

// A module-level constant, the form the Start compiler reads (as `readTheme` in `lib/theme.ts`).
const readRaw = createIsomorphicFn()
  .client((): string | undefined => CityCookie.fromDocument(document.cookie))
  .server((): string | undefined => getThemeCookie(CityCookie.NAME))

/**
 * The last city the visitor chose (bloco `city`, DECISIONS.md #845), kept in a cookie like the theme
 * (`lib/theme.ts`): the server reads it from the request in the `beforeLoad` of `/`, so the redirect
 * to the city is decided before any HTML, with no flash and no hydration mismatch. It holds one
 * slug, a public catalog key, never a position nor anything about the person; the visitor's choice
 * is a preference, not a tracker. Read where execution is, with `createIsomorphicFn` (never
 * `typeof window`): _doc-lib/tanstack-start.md#guide/environment-functions,
 * https://tanstack.com/start/latest/docs/framework/react/guide/environment-functions; the server side
 * is `getCookie` of the request (_doc-lib/tanstack-start.md#guide/authentication-server-primitives).
 *
 * Class and not function: the rule has a home (`typescript.md` §6).
 */
export class CityCookie {
  static readonly NAME = 'city'

  /** The raw value, from the request on the server and from `document.cookie` in the browser. */
  static raw(): string | undefined {
    return readRaw()
  }

  /**
   * The remembered city, only if the catalog still has it: a cookie of a city the owner removed, or
   * one written by hand, is no city, so nothing is remembered.
   */
  static remembered(
    cities: ReadonlyArray<{ readonly slug: string }>,
  ): string | null {
    const value = CityCookie.raw()

    return cities.find((city) => city.slug === value)?.slug ?? null
  }

  /** Remembers the choice. Browser only, from the visitor's pick (switcher or "usar minha localização"). */
  static write(slug: string): void {
    document.cookie = `${CityCookie.NAME}=${encodeURIComponent(slug)}; path=/; max-age=${ONE_YEAR}; samesite=lax`
  }

  /** The value of this cookie inside a `Cookie` string (`a=1; city=x`), `undefined` when absent. */
  static fromDocument(cookies: string): string | undefined {
    const entry = cookies
      .split('; ')
      .find((item) => item.startsWith(`${CityCookie.NAME}=`))
    if (!entry) return undefined

    return decodeURIComponent(entry.slice(CityCookie.NAME.length + 1))
  }
}
