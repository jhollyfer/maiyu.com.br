import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ThemePalette, type ThemeColor } from '#/lib/theme-palette'

const palette = ThemePalette.read(
  readFileSync(join(import.meta.dirname, '../../styles.css'), 'utf8'),
)

// ThemeContrast covers the base theme. The storefront also paints text over
// tinted cards, the translucent title marker and the dark field fill.
describe.each(['light', 'dark'] as const)('public palette in %s', (mode) => {
  function color(name: string): ThemeColor {
    const value = palette.color(name, mode)
    if (!value) throw new Error('Missing color token --'.concat(name))

    return value
  }

  function check(ink: string, surface: ThemeColor, minimum = 4.5): void {
    expect(
      ThemePalette.contrast(color(ink), surface),
      ink,
    ).toBeGreaterThanOrEqual(minimum)
  }

  it.each([
    'background',
    'card',
    'muted',
    'mint',
    'rose',
    'lilac',
    'green',
    'sky',
  ])('keeps text and focus visible on %s', (surface) => {
    const background = color('public-'.concat(surface))
    check('foreground', background)
    check('public-muted-foreground', background)
    check('public-highlight', background)
    check('public-ring', background, 3)
  })

  it('keeps the title legible across the marker', () => {
    const marker = ThemePalette.faded(color('public-marker'), 0.44)
    for (const stop of ['public-sky', 'public-mint', 'public-green']) {
      check('public-highlight', ThemePalette.over(marker, color(stop)))
    }
  })

  it('keeps actions and the featured case legible', () => {
    check('public-primary-foreground', color('public-primary'))
    check('public-primary-foreground', color('public-accent'))
    const badge = ThemePalette.faded(color('on-navy'), 0.1)
    check('on-navy', ThemePalette.over(badge, color('public-band')))
    check('on-navy', color('public-band'))
    check('public-primary', color('public-band'))
  })

  it('uses the soft shadcn border and input tokens at rest', () => {
    if (mode === 'light') {
      expect(color('input')).toEqual(color('border'))
      return
    }

    expect(color('border').alpha).toBe(0.1)
    expect(color('input').alpha).toBe(0.15)
  })

  it('keeps field text, focus and errors visible, including on hover', () => {
    const opacity = { light: 0, dark: 0.3 }
    const fill = ThemePalette.faded(color('input'), opacity[mode])
    const card = color('public-card')
    check('public-error', card)
    for (const surface of [
      card,
      ThemePalette.over(fill, card),
      color('public-muted'),
    ]) {
      check('public-muted-foreground', surface)
      check('foreground', surface)
      check('public-error', surface, 3)
      check('public-ring', surface, 3)
    }
  })
})
