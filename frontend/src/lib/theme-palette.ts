/**
 * The colors of the project's theme, read from `styles.css` as text: the light `:root` and the
 * `@variant dark` block, each token resolved to sRGB. It serves what cannot wait for a browser
 * (`_standards/frontend.md` §6, "Contraste provado", DECISIONS.md #1195): the contrast test of the
 * theme (`theme-contrast.test.ts`) and the `theme-color` of the page (`scripts/generate-icons.mjs`).
 *
 * It reads what the theme is written in: `oklch()` (with `/ alpha`) and `var(--other)`. A color of
 * the theme is `oklch()` and nothing else (the owner's word, DECISIONS.md #1199): any other notation
 * answers `null` here and is listed by `foreign`, which `theme-contract.test.ts` holds empty: a color
 * token is `oklch()`, a `var()`, `transparent` or `currentColor`, with no list of names (#1250). Where a
 * platform only takes hex (the `theme-color` meta), `hex` derives it from the token.
 * No import and only erasable syntax: `generate-icons.mjs` loads this file in plain Node.
 *
 * The conversion is the CSS Color 4 one (https://www.w3.org/TR/css-color-4/#color-conversion-code,
 * OKLab to linear sRGB), clipped to the gamut; the ratio is WCAG 2.2's
 * (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio).
 */
export type ThemeMode = 'light' | 'dark'

/** sRGB channels from 0 to 1, with the alpha the token carries. */
export type ThemeColor = Readonly<{
  red: number
  green: number
  blue: number
  alpha: number
}>

type Tokens = ReadonlyMap<string, string>

const COMMENT = /\/\*[\s\S]*?\*\//g
const DECLARATION = /--([\w-]+)\s*:\s*([^;{}]+);/g
const OKLCH =
  /^oklch\(\s*([\d.]+%?|none)\s+([\d.]+%?|none)\s+([\d.]+(?:deg)?|none)\s*(?:\/\s*([\d.]+%?))?\s*\)$/
/** A color function that is not `oklch()`, or a hex color, anywhere in a value. */
const FOREIGN_FUNCTION =
  /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|color)\(/i
/** What a color token may be besides a reference: the house notation and the two CSS keywords. */
const PLAIN_OKLCH = /^oklch\([^()]*\)$/i
const COLOR_KEYWORD = /^(?:transparent|currentcolor)$/i
const COLOR_NAMESPACE = 'color-'
const REFERENCE = /var\(\s*--([\w-]+)/g
const VAR = /^var\(\s*--([\w-]+)\s*(?:,\s*(.+))?\)$/
const MAX_VAR_DEPTH = 8

export class ThemePalette {
  private readonly light: Tokens
  private readonly dark: Tokens

  // Fields assigned by hand, not parameter properties: Node's type stripping refuses those.
  private constructor(light: Tokens, dark: Tokens) {
    this.light = light
    this.dark = dark
  }

  /** The palette of a `styles.css`: every `:root` block, and inside them the `@variant dark` one. */
  static read(css: string): ThemePalette {
    const roots = ThemePalette.blocks(css.replace(COMMENT, ''), ':root')
    const darks = roots.flatMap((root) =>
      ThemePalette.blocks(root, '@variant dark'),
    )
    // Each root loses its own dark block, braces and all: cutting the dark text out of every root
    // would also empty a light root that happens to read the same.
    const lights = roots.map((root) =>
      ThemePalette.blocks(root, '@variant dark').reduce(
        (rest, dark) => rest.replace(`{${dark}}`, '{}'),
        root,
      ),
    )
    const light = ThemePalette.declarations(lights.join('\n'))

    return new ThemePalette(
      light,
      new Map([...light, ...ThemePalette.declarations(darks.join('\n'))]),
    )
  }

  /**
   * What the theme writes in anything but `oklch()`, as `--name: value`, in any block of the
   * stylesheet. Two readings, no list of color names to keep:
   *
   * - a **color token** (a `--color-*` of the theme and every token it reads through `var()`,
   *   fallbacks included) holds only what `isColor` admits, so `tomato` fails as `inherit` does;
   * - any other custom property (a shadow, the tones of a library's toast) fails when its value
   *   carries a hex color or a color function other than `oklch()`.
   */
  static foreign(css: string): Array<string> {
    const declared = [...css.replace(COMMENT, '').matchAll(DECLARATION)].map(
      (match) => [match[1] ?? '', (match[2] ?? '').trim()] as const,
    )
    const colors = ThemePalette.colorTokens(declared)

    return declared
      .filter(([name, value]) => {
        if (colors.has(name)) return !ThemePalette.isColor(value)

        return FOREIGN_FUNCTION.test(value.replace(/oklch\([^()]*\)/gi, ''))
      })
      .map(([name, value]) => `--${name}: ${value}`)
  }

  /** A color the theme can be read in: `oklch()`, a reference (with such a fallback), or a keyword. */
  private static isColor(value: string): boolean {
    const text = value.trim()
    if (PLAIN_OKLCH.test(text) || COLOR_KEYWORD.test(text)) return true

    const reference = VAR.exec(text)
    if (reference === null) return false
    if (reference[2] === undefined) return true

    return ThemePalette.isColor(reference[2])
  }

  /** The names of the color tokens: each `--color-*` and what they read, however deep. */
  private static colorTokens(
    declared: ReadonlyArray<readonly [string, string]>,
  ): Set<string> {
    const found = new Set(
      declared
        .map(([name]) => name)
        .filter((name) => name.startsWith(COLOR_NAMESPACE)),
    )
    let grew = true
    while (grew) {
      const before = found.size
      for (const [name, value] of declared) {
        if (!found.has(name)) continue
        for (const reference of value.matchAll(REFERENCE))
          found.add(reference[1] ?? '')
      }
      grew = found.size > before
    }

    return found
  }

  /** The token in a mode, or `null` when it is missing or written in a notation this does not read. */
  color(name: string, mode: ThemeMode): ThemeColor | null {
    return this.resolve(`var(--${name})`, this.tokens(mode), 0)
  }

  has(name: string): boolean {
    return this.light.has(name)
  }

  /** `#rrggbb` of an opaque token, as a `<meta name="theme-color">` takes it. */
  hex(name: string, mode: ThemeMode): string | null {
    const color = this.color(name, mode)
    if (color === null) return null

    return ThemePalette.toHex(color)
  }

  static toHex(color: ThemeColor): string {
    const channels = [color.red, color.green, color.blue].map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, '0'),
    )

    return `#${channels.join('')}`
  }

  /** `front` painted over an opaque `back`: what the eye sees of a translucent token. */
  static over(front: ThemeColor, back: ThemeColor): ThemeColor {
    const mix = (top: number, bottom: number): number =>
      top * front.alpha + bottom * (1 - front.alpha)

    return {
      red: mix(front.red, back.red),
      green: mix(front.green, back.green),
      blue: mix(front.blue, back.blue),
      alpha: 1,
    }
  }

  /** `color` with its alpha multiplied, as `bg-success/10` does to `--success`. */
  static faded(color: ThemeColor, alpha: number): ThemeColor {
    return { ...color, alpha: color.alpha * alpha }
  }

  /** The WCAG contrast ratio of two opaque colors, from 1 to 21. */
  static contrast(first: ThemeColor, second: ThemeColor): number {
    const lighter = Math.max(
      ThemePalette.luminance(first),
      ThemePalette.luminance(second),
    )
    const darker = Math.min(
      ThemePalette.luminance(first),
      ThemePalette.luminance(second),
    )

    return (lighter + 0.05) / (darker + 0.05)
  }

  private tokens(mode: ThemeMode): Tokens {
    const byMode: Readonly<Record<ThemeMode, Tokens>> = {
      light: this.light,
      dark: this.dark,
    }

    return byMode[mode]
  }

  private resolve(
    value: string,
    tokens: Tokens,
    depth: number,
  ): ThemeColor | null {
    const text = value.trim()
    const reference = VAR.exec(text)
    if (reference !== null) {
      if (depth >= MAX_VAR_DEPTH) return null
      const next = tokens.get(reference[1] ?? '') ?? reference[2]
      if (next === undefined) return null

      return this.resolve(next, tokens, depth + 1)
    }

    return ThemePalette.fromOklch(text)
  }

  /** The balanced `{ ... }` bodies that follow each `head` in `css`. */
  private static blocks(css: string, head: string): Array<string> {
    const found: Array<string> = []
    let from = css.indexOf(head)
    while (from !== -1) {
      const open = css.indexOf('{', from)
      if (open === -1) break
      let depth = 0
      let end = open
      for (let index = open; index < css.length; index += 1) {
        if (css[index] === '{') depth += 1
        if (css[index] === '}') depth -= 1
        if (depth === 0) {
          end = index
          break
        }
      }
      found.push(css.slice(open + 1, end))
      from = css.indexOf(head, end)
    }

    return found
  }

  private static declarations(body: string): Map<string, string> {
    return new Map(
      [...body.matchAll(DECLARATION)].map((match) => [
        match[1] ?? '',
        (match[2] ?? '').trim(),
      ]),
    )
  }

  private static number(text: string | undefined, whole: number): number {
    if (text === undefined || text === 'none') return 0
    if (text.endsWith('%')) return (Number.parseFloat(text) / 100) * whole

    return Number.parseFloat(text)
  }

  private static fromOklch(text: string): ThemeColor | null {
    const match = OKLCH.exec(text)
    if (match === null) return null

    const lightness = ThemePalette.number(match[1], 1)
    const chroma = ThemePalette.number(match[2], 0.4)
    const hue = (ThemePalette.number(match[3], 360) * Math.PI) / 180
    let alpha = 1
    if (match[4] !== undefined) alpha = ThemePalette.number(match[4], 1)

    const a = chroma * Math.cos(hue)
    const b = chroma * Math.sin(hue)
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3

    return {
      red: ThemePalette.gamma(
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      ),
      green: ThemePalette.gamma(
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      ),
      blue: ThemePalette.gamma(
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
      ),
      alpha,
    }
  }

  /** Linear light to the sRGB transfer curve, clipped to the gamut. */
  private static gamma(linear: number): number {
    const clipped = Math.min(1, Math.max(0, linear))
    if (clipped <= 0.0031308) return 12.92 * clipped

    return 1.055 * clipped ** (1 / 2.4) - 0.055
  }

  private static luminance(color: ThemeColor): number {
    const linear = (channel: number): number => {
      if (channel <= 0.04045) return channel / 12.92

      return ((channel + 0.055) / 1.055) ** 2.4
    }

    return (
      0.2126 * linear(color.red) +
      0.7152 * linear(color.green) +
      0.0722 * linear(color.blue)
    )
  }
}

type ContrastPair = Readonly<{
  /** The token of the text, or of the line that draws the control. */
  front: string
  /** The surface under it. */
  back: string
  /** `bg-<back>/10`: the pale background of a status, painted over `background`. */
  tint?: number
  minimum: number
}>

const TEXT_MINIMUM = 4.5
const CONTROL_MINIMUM = 3
const MODES: ReadonlyArray<ThemeMode> = ['light', 'dark']

const CONTRAST_PAIRS: ReadonlyArray<ContrastPair> = [
  { front: 'foreground', back: 'background', minimum: TEXT_MINIMUM },
  { front: 'card-foreground', back: 'card', minimum: TEXT_MINIMUM },
  { front: 'popover-foreground', back: 'popover', minimum: TEXT_MINIMUM },
  { front: 'primary-foreground', back: 'primary', minimum: TEXT_MINIMUM },
  { front: 'secondary-foreground', back: 'secondary', minimum: TEXT_MINIMUM },
  { front: 'accent-foreground', back: 'accent', minimum: TEXT_MINIMUM },
  { front: 'muted-foreground', back: 'muted', minimum: TEXT_MINIMUM },
  { front: 'muted-foreground', back: 'background', minimum: TEXT_MINIMUM },
  { front: 'muted-foreground', back: 'card', minimum: TEXT_MINIMUM },
  // `destructive` as text: the message of a field and the destructive button of the registry.
  { front: 'destructive', back: 'background', minimum: TEXT_MINIMUM },
  { front: 'destructive', back: 'card', minimum: TEXT_MINIMUM },
  { front: 'link', back: 'background', minimum: TEXT_MINIMUM },
  { front: 'link', back: 'card', minimum: TEXT_MINIMUM },
  { front: 'link', back: 'muted', minimum: TEXT_MINIMUM },
  // The status variants of `Badge` and `Alert`: the ink over `bg-<status>/10`.
  {
    front: 'success-foreground',
    back: 'success',
    tint: 0.1,
    minimum: TEXT_MINIMUM,
  },
  {
    front: 'warning-foreground',
    back: 'warning',
    tint: 0.1,
    minimum: TEXT_MINIMUM,
  },
  { front: 'info-foreground', back: 'info', tint: 0.1, minimum: TEXT_MINIMUM },
  {
    front: 'badge-neutral-foreground',
    back: 'badge-neutral',
    minimum: TEXT_MINIMUM,
  },
  {
    front: 'badge-info-foreground',
    back: 'badge-info',
    minimum: TEXT_MINIMUM,
  },
  { front: 'sidebar-foreground', back: 'sidebar', minimum: TEXT_MINIMUM },
  {
    front: 'sidebar-primary-foreground',
    back: 'sidebar-primary',
    minimum: TEXT_MINIMUM,
  },
  {
    front: 'sidebar-accent-foreground',
    back: 'sidebar-accent',
    minimum: TEXT_MINIMUM,
  },
  { front: 'background', back: 'surface-invert', minimum: TEXT_MINIMUM },
  // The focus ring.
  { front: 'ring', back: 'background', minimum: CONTROL_MINIMUM },
]

/** Where a field sits, and the tint of `--input` the registry fills it with (`dark:bg-input/30`). */
const FIELD_SURFACES: ReadonlyArray<string> = ['background', 'card', 'popover']
const FIELD_FILL: Readonly<Record<ThemeMode, number>> = { light: 0, dark: 0.3 }

/**
 * The contrast the theme owes, measured from its tokens (`_standards/frontend.md` §6, "Contraste
 * provado"; DECISIONS.md #1195): 4.5:1 for text (WCAG 2.2, 1.4.3) and 3:1 for what draws a control,
 * the focus ring and the border of a field (1.4.11). `failures` answers one line per pair under its
 * minimum, with the theme and the measure, and nothing for a theme that holds. A translucent token
 * is measured as painted, over the surface under it.
 *
 * The border of a field (`--input`) is charged against each surface a field sits on and against the
 * field's own fill, with the text and the placeholder over that fill and the focus and error borders
 * against the surface. The brand pair is charged only in the theme that declares `--brand`.
 */
export class ThemeContrast {
  static failures(palette: ThemePalette): Array<string> {
    const found = MODES.flatMap((mode) => [
      ...CONTRAST_PAIRS.flatMap((pair) =>
        ThemeContrast.pair(palette, mode, pair),
      ),
      ...ThemeContrast.brand(palette, mode),
      ...FIELD_SURFACES.flatMap((surface) =>
        ThemeContrast.field(palette, mode, surface),
      ),
    ])

    // A missing token is read by several pairs: one line says it.
    return [...new Set(found)]
  }

  /** The token as painted over the page: opaque, whatever alpha it carries. */
  private static painted(
    palette: ThemePalette,
    name: string,
    mode: ThemeMode,
  ): ThemeColor | null {
    const color = palette.color(name, mode)
    const page = palette.color('background', mode)
    if (color === null || page === null) return null

    return ThemePalette.over(color, ThemePalette.over(page, page))
  }

  private static missing(name: string, mode: ThemeMode): Array<string> {
    return [`${mode}: --${name} falta no styles.css ou não está em oklch()`]
  }

  /** One line when `front` drawn over `back` is under `minimum`. */
  private static measure(
    mode: ThemeMode,
    label: string,
    front: ThemeColor,
    back: ThemeColor,
    minimum: number,
  ): Array<string> {
    const ratio = ThemePalette.contrast(ThemePalette.over(front, back), back)
    if (ratio >= minimum) return []

    return [`${mode}: ${label}: ${ratio.toFixed(2)}:1 (mínimo ${minimum}:1)`]
  }

  private static pair(
    palette: ThemePalette,
    mode: ThemeMode,
    pair: ContrastPair,
    label: string = `--${pair.front} sobre --${pair.back}`,
  ): Array<string> {
    const front = palette.color(pair.front, mode)
    const surface = ThemeContrast.painted(palette, pair.back, mode)
    const page = ThemeContrast.painted(palette, 'background', mode)
    if (front === null) return ThemeContrast.missing(pair.front, mode)
    if (surface === null || page === null)
      return ThemeContrast.missing(pair.back, mode)
    if (pair.tint === undefined)
      return ThemeContrast.measure(mode, label, front, surface, pair.minimum)

    const status = palette.color(pair.back, mode) ?? surface
    const tinted = ThemePalette.over(
      ThemePalette.faded(status, pair.tint),
      page,
    )

    return ThemeContrast.measure(
      mode,
      `--${pair.front} sobre --${pair.back}/${pair.tint * 100}`,
      front,
      tinted,
      pair.minimum,
    )
  }

  /** The symbol of the `BrandMark` over its disc: `--primary-foreground` while the theme names no ink. */
  private static brand(palette: ThemePalette, mode: ThemeMode): Array<string> {
    if (!palette.has('brand')) return []

    let front = 'primary-foreground'
    if (palette.has('brand-foreground')) front = 'brand-foreground'

    return ThemeContrast.pair(
      palette,
      mode,
      { front, back: 'brand', minimum: CONTROL_MINIMUM },
      `--${front} (símbolo da marca) sobre --brand`,
    )
  }

  private static field(
    palette: ThemePalette,
    mode: ThemeMode,
    surface: string,
  ): Array<string> {
    const back = ThemeContrast.painted(palette, surface, mode)
    const input = palette.color('input', mode)
    if (input === null) return ThemeContrast.missing('input', mode)
    if (back === null) return ThemeContrast.missing(surface, mode)

    const fill = ThemePalette.over(
      ThemePalette.faded(input, FIELD_FILL[mode]),
      back,
    )
    const over = (
      token: string,
      label: string,
      under: ThemeColor,
      minimum: number,
    ): Array<string> => {
      const color = palette.color(token, mode)
      if (color === null) return ThemeContrast.missing(token, mode)

      return ThemeContrast.measure(mode, label, color, under, minimum)
    }

    return [
      ...over(
        'input',
        `--input (borda de campo) sobre --${surface}`,
        back,
        CONTROL_MINIMUM,
      ),
      ...over(
        'input',
        `--input (borda de campo) sobre o fundo do campo em --${surface}`,
        fill,
        CONTROL_MINIMUM,
      ),
      ...over(
        'foreground',
        `--foreground sobre o fundo do campo em --${surface}`,
        fill,
        TEXT_MINIMUM,
      ),
      ...over(
        'muted-foreground',
        `--muted-foreground (placeholder) sobre o fundo do campo em --${surface}`,
        fill,
        TEXT_MINIMUM,
      ),
      ...over(
        'ring',
        `--ring (borda de foco) sobre --${surface}`,
        back,
        CONTROL_MINIMUM,
      ),
      ...over(
        'destructive',
        `--destructive (borda de erro) sobre --${surface}`,
        back,
        CONTROL_MINIMUM,
      ),
    ]
  }
}
