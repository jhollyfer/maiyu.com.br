import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { __unstable__loadDesignSystem } from '@tailwindcss/node'
import { describe, expect, it } from 'vitest'

import { FirstCycle } from '#/lib/first-cycle'
import { ThemePalette } from '#/lib/theme-palette'

/**
 * What the kit reads from the project's theme beyond the classes its source writes
 * (`theme-tokens.test.ts`): the `dark` variant that follows the system when `<html>` has no theme
 * class, and the closed list of color and font names the `ui/` patches and the screens use
 * (`_standards/frontend.md` §6, "Tokens e tema", DECISIONS.md #915). A `styles.css` merged by hand
 * after the sync that loses one of them breaks here, not silently on the screen.
 * _doc-lib/tailwindcss.md#dark-mode, #adding-custom-styles, #theme.
 */
const SRC = join(import.meta.dirname, '..')
const css = readFileSync(join(SRC, 'styles.css'), 'utf8')

/** The names the kit reads, each a `--color-*` of `@theme`. The project tunes the value, never the name. */
const COLORS = [
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'link',
  'surface-raised',
  'surface-sunken',
  'surface-invert',
  'badge-neutral',
  'badge-neutral-foreground',
  'badge-info',
  'badge-info-foreground',
  'brand',
  'brand-foreground',
] as const

/** The widths of content by role (`max-w-<name>`), each a `--container-*` of `@theme` (DECISIONS.md #1035).
 * `max-w-prose` is Tailwind's own (65ch) and reads no token. */
const CONTAINERS = ['form', 'page', 'column'] as const

/** Only the rules count: the comment above the reduced-motion block names the global kill it refuses. */
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')

async function compile(candidates: Array<string>): Promise<string> {
  const design = await __unstable__loadDesignSystem(css, { base: SRC })
  return design
    .candidatesToCss(candidates)
    .filter((rule) => rule !== null)
    .join('\n')
}

describe('theme contract', () => {
  it('the dark variant answers the dark class', async () => {
    expect(await compile(['dark:bg-background'])).toMatch(
      /:where\(\.dark, \.dark \*\)/,
    )
  })

  it('the dark variant follows the system when <html> has no light class', async () => {
    const out = await compile(['dark:bg-background'])

    expect(out).toMatch(/@media \(prefers-color-scheme: dark\)/)
    expect(out).toMatch(/:root:not\(\.light\)/)
  })

  it('the dark tokens sit under the variant, not under a bare .dark block', () => {
    expect(css).not.toMatch(/^\.dark\s*\{/m)
    expect(css).toMatch(/@variant dark\s*\{[^}]*color-scheme:\s*dark/)
  })

  it('no rule reads the .dark class by hand: with system it is absent, so it goes through @variant dark', () => {
    const handWritten = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !/:(where|is)\(/.test(line))
      .filter((line) => /(^|[\s,])\.dark[\s.:,{]/.test(line))
      .map((line) => line.trim())

    expect(handWritten).toEqual([])
  })

  // The owner's word (DECISIONS.md #1199): a color of the theme is `oklch()`, whatever block declares
  // it. Hex, `rgb()`, `hsl()` and a color name fail here; what a platform only takes as hex (the
  // `theme-color` meta, the app icons) is derived from the token by code, never written in the theme.
  it('every color token is written in oklch()', () => {
    // In its first sync cycle (`lib/first-cycle.ts`, DECISIONS.md #1251): listed in the project,
    // an error in the kit's own skeleton (`scripts/kit-theme.test.mjs`).
    expect(
      FirstCycle.findings('cor do tema em oklch()', ThemePalette.foreign(css)),
    ).toEqual([])
  })

  it.each(COLORS)('declares the color %s', (name) => {
    expect(css).toMatch(new RegExp(`--color-${name}:\\s*\\S`))
  })

  it('declares font-heading, the registry titles read it', async () => {
    expect(await compile(['font-heading'])).toMatch(/font-family/)
  })

  it.each(CONTAINERS)('declares the container %s', async (name) => {
    expect(css).toMatch(new RegExp(`--container-${name}:\\s*\\S`))
    expect(await compile([`max-w-${name}`])).toMatch(
      new RegExp(`max-width: var\\(--container-${name}\\)`),
    )
  })

  it('the brand falls back to primary while the project declares no --brand', () => {
    expect(css).toMatch(/--color-brand:\s*var\(--brand,\s*var\(--primary\)\)/)
    expect(css).toMatch(
      /--color-brand-foreground:\s*var\(\s*--brand-foreground,\s*var\(--primary-foreground\)\s*\)/,
    )
  })
})

/**
 * Reduced motion (`_standards/frontend.md` §10.5, DECISIONS.md #1192): the three cases of lowcodejs'
 * `styles.test.ts`. One block covers every popup of the registry, the ones installed later too.
 */
describe('reduced motion', () => {
  const reduced = rules.slice(
    rules.indexOf('(prefers-reduced-motion: reduce) {\n  * {'),
  )

  it('has no global kill of animations and transitions', () => {
    expect(rules).not.toMatch(/animation-duration:\s*0\.01ms/)
    expect(rules).not.toMatch(/transition-duration:\s*0\.01ms/)
    expect(rules).not.toMatch(/\*[^{]*\{[^}]*animation:\s*none/)
  })

  it('drops the scale and the offset of popup entrances and exits', () => {
    expect(reduced).toMatch(/--tw-enter-scale:\s*1 !important/)
    expect(reduced).toMatch(/--tw-enter-translate-x:\s*0 !important/)
    expect(reduced).toMatch(/--tw-enter-translate-y:\s*0 !important/)
    expect(reduced).toMatch(/--tw-exit-scale:\s*1 !important/)
    expect(reduced).toMatch(/--tw-exit-translate-x:\s*0 !important/)
    expect(reduced).toMatch(/--tw-exit-translate-y:\s*0 !important/)
  })

  it('keeps the fade', () => {
    expect(rules).not.toMatch(/--tw-(enter|exit)-opacity/)
  })
})
