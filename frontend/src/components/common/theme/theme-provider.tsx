import * as React from 'react'

import { applyTheme, writeTheme } from '#/lib/theme'
import type { Theme } from '#/lib/theme'

import { ThemeContext } from './theme-context'

type ThemeProviderProps = Readonly<{
  /** The theme that the root `loader` read from the cookie. */
  theme: Theme
  children: React.ReactNode
}>

/**
 * The page's theme. The preference comes from the cookie (read on the server, with no flash)
 * and changes through `setTheme`, which saves the cookie and swaps the `<html>` class in
 * the same click. `system` needs no script: the `dark` variant of `styles.css` reads
 * `prefers-color-scheme` when `<html>` has no theme class (DECISIONS.md #915).
 * _doc-lib/shadcn.md#docs/dark-mode/tanstack-start; _doc-lib/tailwindcss.md#dark-mode.
 */
export function ThemeProvider({
  theme: initial,
  children,
}: ThemeProviderProps): React.JSX.Element {
  const [theme, setThemeState] = React.useState(initial)

  function setTheme(next: Theme): void {
    writeTheme(next)
    applyTheme(next)
    setThemeState(next)
  }

  return <ThemeContext value={{ theme, setTheme }}>{children}</ThemeContext>
}
