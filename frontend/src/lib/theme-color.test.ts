import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { THEME_COLOR } from '#/lib/theme-color'
import { ThemePalette } from '#/lib/theme-palette'

/**
 * `lib/theme-color.ts` is generated from the theme and versioned (`scripts/generate-icons.mjs`): it
 * holds while it says the `--background` of the project's `styles.css`, in both themes
 * (`_standards/frontend.md` §6, DECISIONS.md #1196). A background changed without running the
 * script again fails here, not as a browser bar of the old color.
 */
const SRC = join(import.meta.dirname, '..')
const palette = ThemePalette.read(readFileSync(join(SRC, 'styles.css'), 'utf8'))

describe('THEME_COLOR', () => {
  it.each(['light', 'dark'] as const)(
    'is the --background of the %s theme (run `node scripts/generate-icons.mjs` after changing it)',
    (mode) => {
      expect(THEME_COLOR[mode]).toBe(palette.hex('background', mode))
    },
  )
})
