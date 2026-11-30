import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { FirstCycle } from '#/lib/first-cycle'
import { ThemeContrast, ThemePalette } from '#/lib/theme-palette'

/**
 * Every text and background pair of the project's theme holds its minimum contrast in both themes
 * (`_standards/frontend.md` §6, "Contraste provado", DECISIONS.md #1195): 4.5:1 for text (WCAG 2.2,
 * 1.4.3, https://www.w3.org/TR/WCAG22/#contrast-minimum) and 3:1 for what draws a control, the
 * focus ring and the border of a field (1.4.11, https://www.w3.org/TR/WCAG22/#non-text-contrast).
 * The axe of the E2E only sees the pairs a public page happens to paint, and late; this reads the
 * tokens of `styles.css` (`ThemeContrast`, where the pairs are).
 *
 * The kit charges the contract, not the color: the project picks any value that holds the ratio.
 *
 * In its first sync cycle (`lib/first-cycle.ts`, DECISIONS.md #1251): in the project the pairs under
 * the minimum are listed as `aviso:` on every run and the test passes; the kit's own skeleton is held
 * to it as an error (`scripts/kit-theme.test.mjs` in the upstream).
 */
const SRC = join(import.meta.dirname, '..')
const palette = ThemePalette.read(readFileSync(join(SRC, 'styles.css'), 'utf8'))

describe('theme contrast', () => {
  it('every pair of the theme holds its minimum, in the light and in the dark theme', () => {
    expect(
      FirstCycle.findings('contraste do tema', ThemeContrast.failures(palette)),
    ).toEqual([])
  })
})
