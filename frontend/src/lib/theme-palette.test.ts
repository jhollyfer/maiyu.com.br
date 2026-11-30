import { describe, expect, it } from 'vitest'

import { ThemeContrast, ThemePalette } from '#/lib/theme-palette'

const CSS = `
:root {
  /* --ghost: oklch(0 0 0); a comment is not a token */
  --background: oklch(1 0 0);
  --foreground: oklch(0.2 0 0);
  --primary: oklch(0.45 0.15 150);
  --border: oklch(0 0 0 / 10%);
  --destructive: oklch(0.55 0.22 27);
  --warning: oklch(0.8 0.15 85);
  --hex: #1a2B3c;
  --short: #fff;
  --alias: var(--primary);
  --fallback: var(--missing, oklch(0 0 0));
  --named: rebeccapurple;
}

:root {
  @variant dark {
    color-scheme: dark;
    --background: oklch(0.15 0 0);
    --foreground: oklch(0.98 0 0);
  }
}

@theme inline {
  --color-background: var(--background);
}
`

describe('ThemePalette', () => {
  const palette = ThemePalette.read(CSS)

  it('reads the light root and, in the dark, the variant over it', () => {
    expect(palette.hex('background', 'light')).toBe('#ffffff')
    expect(palette.hex('background', 'dark')).toBe('#0b0b0b')
    // A token the dark does not redefine keeps the light value.
    expect(palette.hex('primary', 'dark')).toBe(palette.hex('primary', 'light'))
  })

  it('converts oklch to sRGB as the browser does', () => {
    // The values Chromium 1243 paints for the same notation, read from a canvas.
    expect(palette.hex('primary', 'light')).toBe('#006a20')
    expect(palette.hex('foreground', 'light')).toBe('#161616')
    expect(palette.hex('destructive', 'light')).toBe('#d40c1a')
    expect(palette.hex('warning', 'light')).toBe('#eab532')
  })

  it('reads a reference and the fallback of a reference', () => {
    expect(palette.hex('alias', 'light')).toBe('#006a20')
    expect(palette.hex('fallback', 'light')).toBe('#000000')
  })

  it('carries the alpha of the token', () => {
    expect(palette.color('border', 'light')?.alpha).toBeCloseTo(0.1)
  })

  it('answers null for a missing token and for a notation it does not read', () => {
    expect(palette.color('missing', 'light')).toBeNull()
    expect(palette.color('named', 'light')).toBeNull()
    // The theme is written in oklch(): a hex color is not read, it is reported (`foreign`).
    expect(palette.color('hex', 'light')).toBeNull()
    expect(palette.color('ghost', 'light')).toBeNull()
    expect(palette.has('ghost')).toBe(false)
    expect(palette.has('primary')).toBe(true)
  })

  it('lists the color written in another notation, wherever it is declared', () => {
    const found = ThemePalette.foreign(
      [
        CSS,
        '.toaster { --success-text: hsl(140, 100%, 25%); --info-text: rgb(9 107 206); }',
        '.plain { --gap: 1rem; --ink: oklch(0.2 0 0); --shade: 0 1px 4px oklch(0 0 0 / 0.04); }',
        '.mixed { --ring: color-mix(in oklch, #fff 20%, oklch(0.2 0 0)); }',
      ].join('\n'),
    )

    expect(found).toEqual([
      '--hex: #1a2B3c',
      '--short: #fff',
      '--success-text: hsl(140, 100%, 25%)',
      '--info-text: rgb(9 107 206)',
      '--ring: color-mix(in oklch, #fff 20%, oklch(0.2 0 0))',
    ])
  })

  /**
   * A color token is what a `--color-*` of the theme reads, however deep the `var()`. Its value is
   * `oklch()`, a reference, `transparent` or `currentColor`, and nothing else: no list of names to
   * keep, so `tomato` fails for the same reason `rebeccapurple` does (DECISIONS.md #1199, #1250).
   */
  describe('color tokens', () => {
    const theme = (tokens: string): string =>
      [
        `:root { ${tokens} }`,
        '@theme inline {',
        '  --color-ink: var(--ink);',
        '  --color-brand: var(--brand, var(--ink));',
        '  --color-veil: transparent;',
        '  --color-line: currentColor;',
        '  --font-sans: system-ui, sans-serif;',
        '  --radius-lg: var(--radius);',
        '}',
      ].join('\n')

    it.each(['tomato', 'pink', 'cyan', 'rebeccapurple', 'Canvas', 'red'])(
      'refuses the color name %s',
      (name) => {
        expect(ThemePalette.foreign(theme(`--ink: ${name};`))).toEqual([
          `--ink: ${name}`,
        ])
      },
    )

    it('follows the reference: a token read through a fallback is a color token too', () => {
      expect(
        ThemePalette.foreign(theme('--ink: oklch(0.2 0 0); --brand: gold;')),
      ).toEqual(['--brand: gold'])
    })

    it.each([
      'oklch(0.2 0 0)',
      'oklch(1 0 0 / 15%)',
      'var(--other)',
      'var(--other, oklch(0 0 0))',
      'transparent',
      'currentColor',
    ])('lets %s through', (value) => {
      expect(ThemePalette.foreign(theme(`--ink: ${value};`))).toEqual([])
    })

    it.each([
      'color-mix(in oklch, var(--other) 20%, transparent)',
      'oklch(from var(--other) l c h / 0.5)',
      'var(--other, tomato)',
      'inherit',
    ])('refuses %s: not a color the theme can be read in', (value) => {
      expect(ThemePalette.foreign(theme(`--ink: ${value};`))).toEqual([
        `--ink: ${value}`,
      ])
    })

    it('leaves what is not a color token alone: a font, a radius, a length', () => {
      expect(
        ThemePalette.foreign(
          theme('--ink: oklch(0.2 0 0); --radius: 0.25rem; --gap: tomato;'),
        ),
      ).toEqual([])
    })

    it('reads the token in every block that declares it', () => {
      expect(
        ThemePalette.foreign(
          `${theme('--ink: oklch(0.2 0 0);')}\n:root { @variant dark { --ink: white; } }`,
        ),
      ).toEqual(['--ink: white'])
    })
  })

  it('measures the WCAG ratio: 21 for black on white, 1 for a color on itself', () => {
    const white = { red: 1, green: 1, blue: 1, alpha: 1 }
    const black = { red: 0, green: 0, blue: 0, alpha: 1 }

    expect(ThemePalette.contrast(white, black)).toBeCloseTo(21)
    expect(ThemePalette.contrast(black, white)).toBeCloseTo(21)
    expect(ThemePalette.contrast(white, white)).toBeCloseTo(1)
  })

  it('paints a translucent color over an opaque one', () => {
    const white = { red: 1, green: 1, blue: 1, alpha: 1 }
    const black = { red: 0, green: 0, blue: 0, alpha: 1 }

    expect(
      ThemePalette.toHex(
        ThemePalette.over(ThemePalette.faded(black, 0.5), white),
      ),
    ).toBe('#808080')
  })
})

/**
 * `ThemeContrast.failures`: what `theme-contrast.test.ts` charges of the project's theme and
 * `scripts/kit-theme.test.mjs` of the kit's own skeleton, one line per pair under its minimum.
 */
describe('ThemeContrast.failures', () => {
  const token = (name: string, light: string, dark: string = light): string =>
    `:root { --${name}: ${light}; }\n:root { @variant dark { --${name}: ${dark}; } }`
  const WHITE = 'oklch(1 0 0)'
  const INK = 'oklch(0.2 0 0)'
  // Every token the pairs read, dark ink on white in both themes, so nothing fails.
  const NAMES = [
    ['background', WHITE],
    ['foreground', INK],
    ['card', WHITE],
    ['card-foreground', INK],
    ['popover', WHITE],
    ['popover-foreground', INK],
    ['primary', INK],
    ['primary-foreground', WHITE],
    ['secondary', WHITE],
    ['secondary-foreground', INK],
    ['accent', WHITE],
    ['accent-foreground', INK],
    ['muted', WHITE],
    ['muted-foreground', INK],
    ['destructive', INK],
    ['link', INK],
    ['success', INK],
    ['success-foreground', INK],
    ['warning', INK],
    ['warning-foreground', INK],
    ['info', INK],
    ['info-foreground', INK],
    ['badge-neutral', WHITE],
    ['badge-neutral-foreground', INK],
    ['badge-info', WHITE],
    ['badge-info-foreground', INK],
    ['sidebar', WHITE],
    ['sidebar-foreground', INK],
    ['sidebar-primary', INK],
    ['sidebar-primary-foreground', WHITE],
    ['sidebar-accent', WHITE],
    ['sidebar-accent-foreground', INK],
    ['surface-invert', INK],
    ['ring', INK],
    ['input', INK],
  ] as const
  const theme = (overrides: Readonly<Record<string, string>> = {}): string =>
    NAMES.map(([name, value]) => token(name, overrides[name] ?? value)).join(
      '\n',
    )
  const failures = (css: string): ReadonlyArray<string> =>
    ThemeContrast.failures(ThemePalette.read(css))

  it('a theme whose pairs hold answers nothing', () => {
    expect(failures(theme())).toEqual([])
  })

  it('names the pair, the theme and the measure of a text under 4.5:1', () => {
    expect(failures(theme({ link: 'oklch(0.75 0 0)' }))).toEqual([
      'light: --link sobre --background: 2.23:1 (mínimo 4.5:1)',
      'light: --link sobre --card: 2.23:1 (mínimo 4.5:1)',
      'light: --link sobre --muted: 2.23:1 (mínimo 4.5:1)',
      'dark: --link sobre --background: 2.23:1 (mínimo 4.5:1)',
      'dark: --link sobre --card: 2.23:1 (mínimo 4.5:1)',
      'dark: --link sobre --muted: 2.23:1 (mínimo 4.5:1)',
    ])
  })

  it('charges the border of a field against the surface and against its own fill', () => {
    const found = failures(theme({ input: 'oklch(0.92 0 0)' }))

    expect(found).toContain(
      'light: --input (borda de campo) sobre --card: 1.27:1 (mínimo 3:1)',
    )
    expect(found).toContain(
      'dark: --input (borda de campo) sobre o fundo do campo em --card: 1.18:1 (mínimo 3:1)',
    )
  })

  it('says which token is missing or in a notation it does not read', () => {
    const css = theme().replace('--ring: oklch(0.2 0 0);', '--ring: #161616;')

    expect(failures(css)).toContain(
      'light: --ring falta no styles.css ou não está em oklch()',
    )
  })

  it('charges the brand pair only in the theme that declares --brand', () => {
    expect(failures(`${theme()}\n${token('brand', 'oklch(0.9 0 0)')}`)).toEqual(
      [
        'light: --primary-foreground (símbolo da marca) sobre --brand: 1.35:1 (mínimo 3:1)',
        'dark: --primary-foreground (símbolo da marca) sobre --brand: 1.35:1 (mínimo 3:1)',
      ],
    )
  })
})
