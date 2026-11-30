import { createIsomorphicFn } from '@tanstack/react-start'

import { getThemeCookie } from '#/integrations/theme/get-theme'

/**
 * Light/dark theme (`frontend.md` §3.2, §6): the preference lives in a cookie
 * that the server reads in the root `loader`, so the first HTML already comes out with the
 * right class and no flash. _doc-lib/shadcn.md#docs/dark-mode/tanstack-start.
 */
export const THEME_COOKIE = 'theme'

const ONE_YEAR = 60 * 60 * 24 * 365

export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

/**
 * The class the `<html>` carries. `system` has none: the `dark` variant of `styles.css` reads
 * `prefers-color-scheme` when `<html>` has neither `light` nor `dark`, so the server HTML already
 * paints the system's theme with no script before paint (DECISIONS.md #915).
 */
export const THEME_CLASS = {
  light: 'light',
  dark: 'dark',
  system: '',
} as const satisfies Record<Theme, string>

/** A missing or crooked cookie counts as `system`. */
export function parseTheme(value: unknown): Theme {
  return THEMES.find((theme) => theme === value) ?? 'system'
}

function readCookie(): string | undefined {
  const entry = document.cookie
    .split('; ')
    .find((item) => item.startsWith(`${THEME_COOKIE}=`))

  return entry?.slice(THEME_COOKIE.length + 1)
}

/**
 * The saved theme, read where execution is: from the request's `Cookie` header on the
 * server, from `document.cookie` in the browser (`createIsomorphicFn`, never
 * `typeof window`).
 */
export const readTheme = createIsomorphicFn()
  .client((): Theme => parseTheme(readCookie()))
  .server((): Theme => parseTheme(getThemeCookie(THEME_COOKIE)))

/** Saves the preference. Browser only, from a click. */
export function writeTheme(theme: Theme): void {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR}; samesite=lax`
}

/**
 * Writes the class of the chosen theme on `<html>`, the one the server writes from the cookie.
 * `system` leaves none, and CSS follows the system, also when it changes while the page is open.
 * `color-scheme` comes from `styles.css` with the class, so an inline one left by an older version
 * is cleared.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  if (THEME_CLASS[theme]) root.classList.add(THEME_CLASS[theme])
  root.style.removeProperty('color-scheme')
}

/**
 * The theme on screen, `light` or `dark`, for code that must know it (a toggle with two states, a
 * print that forces light). Browser only. Never `classList.contains('dark')` alone: with `system`
 * `<html>` has no class and the system's dark comes from CSS (DECISIONS.md #915).
 */
export function resolvedTheme(): 'light' | 'dark' {
  const root = document.documentElement
  if (root.classList.contains('dark')) return 'dark'
  if (root.classList.contains('light')) return 'light'
  if (matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'
  return 'light'
}
